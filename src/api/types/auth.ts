import type { FamilyRole } from "./group";
import type { GroupPlan } from "./plan";

export type User = {
    login: string
    name: string
    email: string,
    phone: string | null // Digits only, e.g. "11912345678"
    avatar: string | null // "data:image/jpeg;base64,..." (256x256)
    pendingEmail: string | null // New email asked in Perfil, waiting for its link; `email` is still the account's email
    // null until the user joins or creates a family (then the app shows /onboarding)
    group: {
        title: string
        totalMembers: number
        role: FamilyRole
        plan?: GroupPlan // Missing on an older API: then no plan is shown (never a guessed "Grátis")
    } | null
}

export type LoginResponse = {
    token: string,
    user: User
}

export type ProfileUpdate = {
    name: string
    email: string
    phone: string // Digits only; "" removes the phone
}
