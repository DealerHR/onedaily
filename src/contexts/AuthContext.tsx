import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { Session, User } from '@supabase/supabase-js';
import { supabase, Profile } from '../lib/supabase';

interface AuthContextType {
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  isAdmin: boolean;
  signUp: (email: string, password: string, fullName: string, organization: string) => Promise<{ error: Error | null }>;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
  trackToolUsage: (toolName: string) => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const toError = (error: unknown, fallback: string): Error => {
  if (error instanceof Error && error.message) {
    return error;
  }

  if (typeof error === 'object' && error !== null && 'message' in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === 'string' && message) {
      return new Error(message);
    }
  }

  return new Error(fallback);
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    let sessionVersion = 0;

    const applySession = (session: Session | null) => {
      const currentVersion = ++sessionVersion;
      setUser(session?.user ?? null);
      setProfile(null);
      setLoading(false);

      if (session?.user) {
        window.setTimeout(() => {
          if (currentVersion === sessionVersion) {
            void loadProfile(session.user.id);
          }
        }, 0);
      }
    };

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      applySession(session);
    });

    const initializeAuth = async () => {
      const versionAtStart = sessionVersion;

      try {
        const { data: { session }, error } = await supabase.auth.getSession();

        if (!isMounted || sessionVersion !== versionAtStart) return;

        if (error) {
          applySession(null);
          return;
        }

        applySession(session);
      } catch (error) {
        console.error('Unable to initialize authentication:', error);
        if (isMounted && sessionVersion === versionAtStart) {
          applySession(null);
        }
      } finally {
        if (isMounted && sessionVersion === versionAtStart) setLoading(false);
      }
    };

    void initializeAuth();

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const loadProfile = async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();

      if (error) throw error;

      if (data?.is_active === false) {
        await supabase.auth.signOut();
        alert('Your account has been deactivated. Please contact support for assistance.');
        setProfile(null);
        setUser(null);
        return;
      }

      setProfile(data);
    } catch (error) {
      console.error('Unable to load the user profile:', error);
      setProfile(null);
    } finally {
      setLoading(false);
    }
  };

  const signUp = async (email: string, password: string, fullName: string, organization: string) => {
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName,
            organization,
          },
        },
      });

      if (error) throw error;

      if (data.user) {
        const { error: upsertError } = await supabase
          .from('profiles')
          .upsert(
            {
              id: data.user.id,
              email: data.user.email!,
              full_name: fullName,
              organization,
            },
            { onConflict: 'id' }
          );

        if (upsertError) throw upsertError;

        await new Promise(resolve => setTimeout(resolve, 500));
        await loadProfile(data.user.id);
      }

      return { error: null };
    } catch (error) {
      return { error: toError(error, 'Unable to create your account. Please try again.') };
    }
  };

  const signIn = async (email: string, password: string) => {
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) throw error;
      return { error: null };
    } catch (error) {
      return { error: toError(error, 'Unable to sign in. Please try again.') };
    }
  };

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  const trackToolUsage = async (toolName: string) => {
    if (!user) return;

    await supabase
      .from('tool_usage')
      .insert([
        {
          user_id: user.id,
          tool_name: toolName,
        },
      ]);
  };

  const refreshProfile = async () => {
    if (user) {
      await loadProfile(user.id);
    }
  };

  const isAdmin = profile?.is_admin ?? false;

  return (
    <AuthContext.Provider value={{ user, profile, loading, isAdmin, signUp, signIn, signOut, trackToolUsage, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  );
};
