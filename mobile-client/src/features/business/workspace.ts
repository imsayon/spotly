export type BusinessMerchant = { id: string; name: string; category?: string };
export type BusinessOutlet = { id: string; name: string; isActive: boolean; address?: string; timezone?: string };
export type BusinessEntry = { id: string; outletId: string; tokenNumber: number; status: "PENDING_ACCEPTANCE" | "WAITING" | "CALLED" | "SERVED" | "MISSED" | "CANCELLED"; createdAt: string };
export type BusinessSnapshot = { merchant: BusinessMerchant | null; outlets: BusinessOutlet[]; queue: BusinessEntry[]; updated: number; verifiedEntryId: string | null };
type Get = (path: string) => Promise<{ data: { data: unknown } }>;

export async function readWorkspace(get: Get, outletId: string, current: () => boolean): Promise<(BusinessSnapshot & { outletId: string }) | undefined> {
  let merchant: BusinessMerchant | null;
  try {
    merchant = (await get("/merchant/me")).data.data as BusinessMerchant | null;
  } catch (error) {
    if ((error as { response?: { status?: number } }).response?.status !== 404) throw error;
    merchant = null;
  }
  if (!current()) return;
  if (!merchant) return { merchant: null, outlets: [], queue: [], updated: Date.now(), outletId: "", verifiedEntryId: null };
  const outlets = (await get(`/outlet/merchant/${encodeURIComponent(merchant.id)}`)).data.data as BusinessOutlet[];
  if (!current()) return;
  const actual = outlets.some(outlet => outlet.id === outletId) ? outletId : outlets[0]?.id ?? "";
  const [queue, verification] = actual ? await Promise.all([
    get(`/queue/outlet/${encodeURIComponent(actual)}`),
    get(`/queue/outlet/${encodeURIComponent(actual)}/verification`),
  ]) : [];
  if (!current()) return;
  return { merchant, outlets, queue: (queue?.data.data ?? []) as BusinessEntry[], outletId: actual,
    verifiedEntryId: (verification?.data.data as { entryId?: string } | null)?.entryId ?? null, updated: Date.now() };
}

export async function createOrResumeBusiness(get: Get, create: () => ReturnType<Get>): Promise<BusinessMerchant> {
  try { return (await get("/merchant/me")).data.data as BusinessMerchant; }
  catch (error) { if ((error as { response?: { status?: number } }).response?.status !== 404) throw error; }
  try { return (await create()).data.data as BusinessMerchant; }
  catch (error) {
    try { return (await get("/merchant/me")).data.data as BusinessMerchant; }
    catch { throw error; }
  }
}
