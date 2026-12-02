import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, NativeModules, Platform } from 'react-native';
import * as Network from 'expo-network';
import { transferFraction } from '../downloadProgress';
import type { SpeechLanguage } from './engine';
import { createModelSession, type ModelSession } from './modelSession';
import {
  createVoiceModel, modelBytes, modelDownloadBytes, modelInstalled, modelStorageBytes, parseVoiceSelections,
  type VoiceModel, type VoiceSelections,
} from './models';
import { needsCellularConfirmation, networkOffline, type VoiceDownloadResult } from './voiceDownloadState';
import { voiceLabInstalled } from './voiceLab';
import { createVoiceWork } from './voiceWork';

type Options = {
  createVoiceSession?: () => ModelSession;
  stopReadAloud(): void;
  savePreference(key: string, value: string): void;
  t(text: string): string;
  appLanguage: string;
  initialValues?: string;
};

export function useVoiceModels({createVoiceSession, stopReadAloud, savePreference, t, appLanguage, initialValues}: Options) {
  const [work] = useState(() => createVoiceWork(createVoiceSession?.() ?? createModelSession(createVoiceModel)));
  const [editedSelections, setSelections] = useState<VoiceSelections>();
  const [modelRevision, setModelRevision] = useState(0);
  const [download, setDownload] = useState<{model: VoiceModel; progress: number} | null>(null);
  const savedSelections = useMemo(() => parseVoiceSelections(initialValues), [initialValues]);
  const voiceSelections = editedSelections ?? savedSelections;
  const currentSelections = useRef(voiceSelections);
  useEffect(() => {currentSelections.current = voiceSelections;}, [voiceSelections]);
  const runtimeAvailable = Platform.OS !== 'web' && !!NativeModules.Onnxruntime;
  const hindi = appLanguage === 'hi';

  useEffect(() => () => { void work.dispose().catch(console.warn); }, [work]);

  const downloadModel = useCallback(async (model: VoiceModel, quiet = false): Promise<VoiceDownloadResult> => {
    if (!runtimeAvailable) {
      Alert.alert(t("Development build needed"), t("This voice requires an app build with the speech runtime. Expo Go cannot run it."));
      return 'failed';
    }
    const result = await work.maintain<VoiceDownloadResult>(async signal => {
      try {
        const network = await Network.getNetworkStateAsync().catch((): Network.NetworkState => ({}));
        if (signal.aborted) return 'cancelled';
        if (networkOffline(network)) {
          if (!quiet) Alert.alert(hindi ? 'इंटरनेट से जुड़ें' : 'Connect to download');
          return 'offline';
        }
        const bytes = modelDownloadBytes(model);
        if (needsCellularConfirmation(network, bytes)) {
          const accepted = await new Promise<boolean>(resolve => Alert.alert(
            hindi ? 'मोबाइल डेटा से डाउनलोड करें?' : 'Download using mobile data?',
            `${(bytes / 1e6).toFixed(1)} MB`,
            [
              {text:hindi ? 'रद्द करें' : 'Cancel', style:'cancel', onPress:() => resolve(false)},
              {text:hindi ? 'डाउनलोड' : 'Download', onPress:() => resolve(true)},
            ],
            {cancelable:true, onDismiss:() => resolve(false)},
          ));
          if (!accepted || signal.aborted) return 'cancelled';
        }
        setDownload({model, progress:0});
        stopReadAloud();
        await work.run(model, async engine => {
          const shared = model === 'kokoro' && modelInstalled('paradee') ? modelBytes('paradee') : 0;
          await engine.install({signal, onProgress: progress => {
            if (signal.aborted) return;
            const total = (progress.totalBytes ?? modelBytes(model)) - shared;
            setDownload({model, progress:transferFraction(progress.completedBytes - shared, total, total)});
          }});
        }, signal);
        if (signal.aborted) return 'cancelled';
        setModelRevision(revision => revision + 1);
        return 'success';
      } catch (error) {
        if (!signal.aborted && !quiet) Alert.alert(t("Voice download failed"), error instanceof Error ? error.message : t("Please try again."));
        return signal.aborted ? 'cancelled' : 'failed';
      } finally {
        setDownload(null);
      }
    });
    return result ?? 'cancelled';
  }, [runtimeAvailable, t, work, hindi, stopReadAloud]);

  const removeModel = useCallback(async (model: VoiceModel) => {
    await work.maintain(async signal => {
      const inUse = () => work.isPreviewing(model) || Object.values(currentSelections.current).some(
        choice => choice.model === model || (model === 'paradee' && choice.model === 'kokoro'),
      );
      if (inUse()) return;
      if (model === 'paradee' && voiceLabInstalled('kokoro')) {
        Alert.alert(hindi ? 'Kokoro के लिए Paradee आवश्यक है' : 'Paradee is needed by Kokoro', hindi ? 'पहले Kokoro हटाएँ।' : 'Remove Kokoro first.');
        return;
      }
      try {
        stopReadAloud();
        await work.run(model, async engine => {
          if (inUse()) return;
          await engine.uninstall();
          setModelRevision(revision => revision + 1);
        }, signal);
      } catch (error) {
        if (!signal.aborted) Alert.alert(t("Could not remove voice"), error instanceof Error ? error.message : t("Please try again."));
      }
    });
  }, [work, hindi, stopReadAloud, t]);
  const updateVoiceSelections = useCallback((next: VoiceSelections) => {
    if (work.isBusy()) return;
    stopReadAloud();
    currentSelections.current = next;
    setSelections(next);
    savePreference('voice-selections', JSON.stringify(next));
  }, [work, stopReadAloud, savePreference]);
  const previewVoice = useCallback((model: VoiceModel, language: SpeechLanguage, text: string, voiceId: string) => {
    stopReadAloud();
    const {rate, expressiveness} = voiceSelections[language];
    return work.run(model, engine => engine.synthesize({text, language, voiceId, rate, expressiveness}));
  }, [stopReadAloud, voiceSelections, work]);
  return {
    installed: modelInstalled,
    downloadBytes: modelDownloadBytes,
    storageBytes: () => runtimeAvailable ? (['paradee', 'kokoro', 'ninada'] as const)
      .reduce((total, model) => total + modelStorageBytes(model), 0) : 0,
    runtimeAvailable, voiceSelections, modelRevision, downloadingModel:download?.model ?? null,
    voiceDownload:download?.progress ?? null, isBusy:work.isBusy, cancelDownload:work.cancelMaintenance,
    updateVoiceSelections, downloadModel, removeModel, previewVoice, beginPreview:work.beginPreview, synthesize:work.run,
  };
}
