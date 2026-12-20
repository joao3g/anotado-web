import type { BillingCycle } from "../types/plan";
import { api } from "./client";

// Admin only. Answers the Asaas payment page; the app sends the user there.
// 409 FOUNDER / ALREADY_SUBSCRIBED, 429 too many tries, 502 Asaas failed, 503 payments off.
export const startCheckout = async (cycle: BillingCycle) => {
    const { data } = await api.post<{ url: string }>("/billing/checkout", { cycle });

    return data.url;
};

// Admin only. Stops the renewals; Premium lasts until premiumUntil. 409 NO_SUBSCRIPTION.
export const cancelSubscription = async () => {
    await api.post("/billing/cancel");
};
