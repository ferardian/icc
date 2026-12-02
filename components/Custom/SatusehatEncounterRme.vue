<script setup lang="ts">
import { addToaster } from '~/common/helpers/toasterHelper';
import {
  getSatusehatEncounterPreview,
  setSatusehatEncounter,
  type SatusehatEncounterWsResponse,
} from '~/services/eklaim/satusehatEncounter';

const props = defineProps<{
  sep?: string;
  isClaimFinal?: boolean;
}>();

const isLoading = ref(false);
const isSubmitting = ref(false);
const noRawat = ref<string | null>(null);
const localEncounters = ref<string[]>([]);
const encounters = ref<string[]>([]);
const newEncounterInput = ref('');
const wsResponse = ref<SatusehatEncounterWsResponse | null>(null);
const serverClaimFinal = ref(false);

const effectiveClaimFinal = computed(() => Boolean(props.isClaimFinal || serverClaimFinal.value));

const isSyncedSuccess = computed(() => wsResponse.value?.metadata?.code === 200);

const syncEncounterListFromPreview = (savedEncounters: string[], simrsEncounters: string[]) => {
  const merged = savedEncounters.length > 0 ? savedEncounters : simrsEncounters;
  encounters.value = Array.from(new Set(merged.map((v) => v.trim()).filter(Boolean)));
};

const loadEncounterData = async () => {
  if (!props.sep) return;
  isLoading.value = true;
  try {
    const data = await getSatusehatEncounterPreview(props.sep);
    noRawat.value = data.no_rawat;
    localEncounters.value = data.local_encounters || [];
    wsResponse.value = data.saved_response || null;
    serverClaimFinal.value = Boolean(data.is_claim_final);

    const savedEncounters = data.saved_request?.data?.encounters || [];
    syncEncounterListFromPreview(savedEncounters, localEncounters.value);
  } catch (err: any) {
    console.error('Load SatuSehat Encounter Error:', err);
  } finally {
    isLoading.value = false;
  }
};

const addEncounterUuid = () => {
  const raw = newEncounterInput.value.trim();
  if (!raw) return;

  const candidates = raw
    .split(/[\s,;]+/)
    .map((v) => v.trim())
    .filter(Boolean);

  const next = new Set(encounters.value);
  candidates.forEach((id) => next.add(id));
  encounters.value = Array.from(next);
  newEncounterInput.value = '';
};

const removeEncounterUuid = (uuid: string) => {
  encounters.value = encounters.value.filter((item) => item !== uuid);
};

const restoreFromSimrs = () => {
  if (localEncounters.value.length === 0) {
    addToaster('Info', 'Tidak ada Encounter SatuSehat di SIMRS untuk SEP ini', 'yellow', 'i-heroicons-information-circle');
    return;
  }
  const merged = new Set([...encounters.value, ...localEncounters.value]);
  encounters.value = Array.from(merged);
};

const copyUuid = async (uuid: string) => {
  try {
    await navigator.clipboard.writeText(uuid);
    addToaster('Disalin', `UUID ${uuid} disalin ke clipboard`, 'green', 'i-heroicons-clipboard-document-check');
  } catch {
    addToaster('Info', 'Gagal menyalin ke clipboard', 'yellow', 'i-heroicons-information-circle');
  }
};

const handleSetEncounter = async () => {
  if (!props.sep) return;
  if (encounters.value.length === 0) {
    addToaster('Validasi', 'Masukkan minimal 1 UUID Encounter SatuSehat', 'yellow', 'i-heroicons-exclamation-triangle');
    return;
  }

  isSubmitting.value = true;
  try {
    const res = await setSatusehatEncounter(props.sep, encounters.value);
    wsResponse.value = res;

    if (res?.metadata?.code === 200) {
      addToaster('Success', 'Encounter SatuSehat (RME) berhasil dikirim ke E-Klaim', 'green', 'i-heroicons-check-circle-20-solid');
    } else {
      const errNo = res?.metadata?.error_no ? ` (${res.metadata.error_no})` : '';
      addToaster(
        'Gagal Set Encounter',
        `${res?.metadata?.message || 'Respons E-Klaim tidak valid'}${errNo}`,
        'red',
        'i-tabler-info-circle-filled'
      );
    }
  } catch (err: any) {
    const msg = err?.data?.metadata?.message || err?.data?.message || err?.message || 'Gagal menghubungi server';
    addToaster('Error', msg, 'red', 'i-tabler-info-circle-filled');
  } finally {
    isSubmitting.value = false;
  }
};

watch(
  () => props.sep,
  (val) => {
    if (val) loadEncounterData();
  },
  { immediate: true }
);

watch(
  () => props.isClaimFinal,
  (val) => {
    if (typeof val === 'boolean') {
      serverClaimFinal.value = val;
    }
  }
);
</script>

<template>
  <div class="border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden bg-white dark:bg-gray-900">
    <!-- Header -->
    <div class="px-4 py-3 bg-gray-50 dark:bg-gray-800/60 border-b border-gray-200 dark:border-gray-700 flex flex-wrap items-center justify-between gap-2">
      <div class="flex items-center gap-2">
        <UIcon name="i-heroicons-link" class="w-4 h-4 text-teal-600 dark:text-teal-400" />
        <h3 class="text-sm font-semibold text-gray-800 dark:text-gray-100">
          Encounter SatuSehat (RME E-Klaim)
        </h3>
        <UBadge v-if="isSyncedSuccess" color="green" variant="subtle" size="xs">
          Terkirim ke E-Klaim
        </UBadge>
        <UBadge v-else-if="wsResponse?.metadata?.code" color="red" variant="subtle" size="xs">
          Gagal ({{ wsResponse.metadata.error_no || wsResponse.metadata.code }})
        </UBadge>
        <UBadge v-else color="gray" variant="subtle" size="xs">
          Belum Diset
        </UBadge>
      </div>

      <div class="flex items-center gap-2">
        <UButton
          v-if="localEncounters.length > 0 && !effectiveClaimFinal"
          size="xs"
          color="gray"
          variant="ghost"
          icon="i-heroicons-arrow-down-tray"
          @click="restoreFromSimrs"
          title="Muat ulang UUID dari tabel satu_sehat_encounter SIMRS"
        >
          Dari SIMRS ({{ localEncounters.length }})
        </UButton>
        <UButton
          size="xs"
          color="gray"
          variant="ghost"
          icon="i-heroicons-arrow-path"
          :loading="isLoading"
          @click="loadEncounterData"
          title="Refresh data Encounter"
        />
      </div>
    </div>

    <!-- Body -->
    <div class="p-4 space-y-4">
      <div v-if="effectiveClaimFinal" class="px-3 py-2 rounded-md bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200 flex items-center gap-2">
        <UIcon name="i-heroicons-lock-closed" class="w-4 h-4 flex-shrink-0" />
        <span>Klaim sudah final. Lakukan <strong>Edit Ulang Klaim</strong> terlebih dahulu jika ingin mengubah Encounter RME (E2009).</span>
      </div>

      <!-- Encounter List -->
      <div class="space-y-2">
        <div class="flex items-center justify-between">
          <span class="text-xs font-medium text-gray-600 dark:text-gray-300">
            Daftar UUID Encounter ({{ encounters.length }})
          </span>
          <span v-if="noRawat" class="text-[11px] font-mono text-gray-400">
            No. Rawat: {{ noRawat }}
          </span>
        </div>

        <div v-if="isLoading" class="text-xs text-gray-400 py-2">
          Memuat UUID Encounter dari SIMRS...
        </div>

        <div v-else-if="encounters.length === 0" class="px-3 py-2.5 rounded-md bg-gray-50 dark:bg-gray-800/50 border border-dashed border-gray-300 dark:border-gray-700 text-xs text-gray-500">
          Belum ada UUID Encounter di <code class="font-mono">satu_sehat_encounter</code> untuk kunjungan ini. Anda dapat memasukkan UUID secara manual di bawah.
        </div>

        <div v-else class="flex flex-wrap gap-2">
          <div
            v-for="uuid in encounters"
            :key="uuid"
            class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-teal-50 dark:bg-teal-900/30 border border-teal-200 dark:border-teal-800 text-xs font-mono text-teal-800 dark:text-teal-200"
          >
            <span>{{ uuid }}</span>
            <button
              type="button"
              class="text-teal-600 hover:text-teal-800 dark:text-teal-300"
              @click="copyUuid(uuid)"
              title="Salin UUID"
            >
              <UIcon name="i-heroicons-clipboard" class="w-3.5 h-3.5" />
            </button>
            <button
              v-if="!effectiveClaimFinal"
              type="button"
              class="text-rose-500 hover:text-rose-700"
              @click="removeEncounterUuid(uuid)"
              title="Hapus UUID dari daftar"
            >
              <UIcon name="i-heroicons-x-mark" class="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      <!-- Manual Input + Submit -->
      <div class="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center justify-between pt-1">
        <div class="flex flex-1 gap-2" v-if="!effectiveClaimFinal">
          <UInput
            v-model="newEncounterInput"
            placeholder="Tambah UUID Encounter manual (contoh: 38db18f9-0349-4e2f-b3fd-f4b4f62f3716)"
            size="sm"
            class="flex-1 font-mono"
            @keyup.enter.prevent="addEncounterUuid"
          />
          <UButton
            size="sm"
            color="gray"
            variant="soft"
            icon="i-heroicons-plus"
            :disabled="!newEncounterInput.trim()"
            @click="addEncounterUuid"
          >
            Tambah
          </UButton>
        </div>

        <UButton
          color="teal"
          variant="solid"
          size="sm"
          icon="i-heroicons-cloud-arrow-up"
          :loading="isSubmitting"
          :disabled="effectiveClaimFinal || encounters.length === 0"
          @click="handleSetEncounter"
        >
          Set Encounter RME
        </UButton>
      </div>

      <!-- Error Notice from E-Klaim -->
      <div
        v-if="wsResponse?.metadata?.code && wsResponse.metadata.code !== 200"
        class="px-3 py-2 rounded-md bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300"
      >
        <span class="font-semibold">E-Klaim Error {{ wsResponse.metadata.error_no || wsResponse.metadata.code }}:</span>
        {{ wsResponse.metadata.message }}
      </div>

      <!-- Validation & FHIR Statistic Result -->
      <div v-if="Array.isArray(wsResponse?.data) && wsResponse.data.length > 0" class="space-y-3 pt-2 border-t border-gray-100 dark:border-gray-800">
        <div
          v-for="item in wsResponse.data"
          :key="item.encounter_id"
          class="p-3 rounded-lg bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700 space-y-2"
        >
          <div class="flex flex-wrap items-center justify-between gap-2">
            <span class="text-xs font-mono font-semibold text-gray-700 dark:text-gray-200">
              {{ item.encounter_id }}
            </span>
            <UBadge :color="item.valid ? 'green' : 'red'" variant="subtle" size="xs">
              {{ item.valid ? 'Encounter Valid di SatuSehat' : 'Encounter Tidak Valid' }}
            </UBadge>
          </div>

          <div v-if="item.data" class="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px] text-gray-600 dark:text-gray-300">
            <div v-if="item.data.patient_name">
              <span class="text-gray-400">Pasien:</span>
              <span class="font-medium text-gray-800 dark:text-gray-100 ml-1">{{ item.data.patient_name }}</span>
              <span v-if="item.data.patient_id" class="font-mono text-gray-500 ml-1">({{ item.data.patient_id }})</span>
            </div>
            <div v-if="item.data.encounter_class">
              <span class="text-gray-400">Class:</span>
              <span class="font-mono font-medium text-gray-800 dark:text-gray-100 ml-1">{{ item.data.encounter_class }}</span>
            </div>
            <div v-if="item.data.period_start" class="sm:col-span-2 font-mono text-[11px]">
              <span class="text-gray-400 font-sans">Periode:</span>
              <span class="ml-1">{{ item.data.period_start }}</span>
              <span v-if="item.data.period_stop"> s/d {{ item.data.period_stop }}</span>
            </div>
          </div>

          <div v-if="Array.isArray(item.statistic) && item.statistic.length > 0" class="flex flex-wrap gap-1.5">
            <span
              v-for="stat in item.statistic"
              :key="stat.resourceType"
              class="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-[11px]"
            >
              <span class="text-gray-600 dark:text-gray-300">{{ stat.resourceType }}:</span>
              <span class="font-bold text-indigo-600 dark:text-indigo-400">{{ stat.count }}</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

