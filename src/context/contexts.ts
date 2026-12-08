// The context objects live apart from their Provider components, so each Provider file exports only components (needed for Vite fast refresh).
import { createContext } from "react"
import { type User } from "../api/types/auth.ts"

type AuthContextType = {
    user: User | null
    login: (token: string, user: User) => void
    logout: () => void
    // Reloads the user from the API (after profile, photo or family changes)
    refreshUser: () => Promise<User>
}

export const AuthContext = createContext<AuthContextType | null>(null)

type DateContextType = {
    currentDate: Date
    setCurrentDate: React.Dispatch<React.SetStateAction<Date>>
}

export const DateContext = createContext<DateContextType | null>(null)

export type ToastType = "info" | "error" | "success";

// One button inside the toast, e.g. "Ver mês" after saving an expense in another month.
export type ToastAction = { label: string, onClick: () => void }

type ToastContextType = {
    addToast: (message: string, type?: ToastType, action?: ToastAction) => void
}

export const ToastContext = createContext<ToastContextType | null>(null);
