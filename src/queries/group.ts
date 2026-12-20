import * as groupService from "../api/services/group.service";

export const familyQuery = () => ({
    queryKey: ['family'],
    queryFn: async () => groupService.getFamily(),
});

// Plan, usage and limits of the family (Settings > Família, Cartões, Recorrências, Conferir fatura).
// Invalidate ['plan'] after anything that changes the usage: cards, recurrences, members, invoice checks.
export const planQuery = () => ({
    queryKey: ['plan'],
    queryFn: async () => groupService.getPlan(),
});
