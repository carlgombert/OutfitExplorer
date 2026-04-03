import { createContext } from "react";

export interface AuthContextType {
  token: string | null;
  username: string | null;
  setUsername: (username: string | null) => void;
  login: (identifier: string, password: string) => Promise<void>;
  register: (
    email: string,
    password: string,
    username: string,
  ) => Promise<void>;
  logout: () => void;
}

export const AuthContext = createContext<AuthContextType | null>(null);
