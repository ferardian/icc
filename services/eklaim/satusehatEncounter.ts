export interface SatusehatStatisticItem {
  resourceType: string;
  count: number;
}

export interface SatusehatEncounterDetailData {
  encounter_id?: string;
  encounter_class?: string;
  period_start?: string;
  period_stop?: string;
  patient_id?: string;
  patient_name?: string;
  date_of_birth?: string;
  gender?: string;
}

export interface SatusehatEncounterResultItem {
  encounter_id: string;
  valid: boolean;
  data?: SatusehatEncounterDetailData;
  statistic?: SatusehatStatisticItem[];
}

export interface SatusehatEncounterWsResponse {
  metadata?: {
    code?: number;
    message?: string;
    error_no?: string;
  };
  data?: SatusehatEncounterResultItem[];
}

export interface SatusehatEncounterPreviewData {
  no_sep: string;
  no_rawat: string | null;
  local_encounters: string[];
  saved_request: {
    metadata?: Record<string, any>;
    data?: {
      encounters?: string[];
    };
  } | null;
  saved_response: SatusehatEncounterWsResponse | null;
  is_claim_final: boolean;
}

function buildAuthHeaders() {
  const tokenStore = useAccessTokenStore();
  return {
    Authorization: `Bearer ${tokenStore?.accessToken}`,
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
}

export async function getSatusehatEncounterPreview(sep: string): Promise<SatusehatEncounterPreviewData> {
  const runtimeConfig = useRuntimeConfig();
  const res = await $fetch<{ metadata?: { code?: number; message?: string }; data?: SatusehatEncounterPreviewData }>(
    `${runtimeConfig.public.API_V2_URL}/eklaim/${encodeURIComponent(sep)}/satusehat-encounter`,
    {
      method: 'GET',
      headers: buildAuthHeaders(),
    }
  );

  if (!res?.data) {
    throw new Error(res?.metadata?.message || 'Gagal memuat data Encounter SatuSehat');
  }

  return res.data;
}

export async function setSatusehatEncounter(
  sep: string,
  encounters: string[]
): Promise<SatusehatEncounterWsResponse> {
  const runtimeConfig = useRuntimeConfig();
  return await $fetch<SatusehatEncounterWsResponse>(
    `${runtimeConfig.public.API_V2_URL}/eklaim/${encodeURIComponent(sep)}/satusehat-encounter`,
    {
      method: 'POST',
      headers: buildAuthHeaders(),
      body: {
        encounters,
      },
    }
  );
}

