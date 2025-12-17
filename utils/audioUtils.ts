export const blobToBase64 = (blob: Blob): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const base64String = reader.result as string;
      // Remove data url prefix (e.g. "data:audio/wav;base64,")
      const base64 = base64String.split(',')[1];
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
};

export const createAudioContext = (): AudioContext => {
  return new (window.AudioContext || (window as any).webkitAudioContext)();
};

export const playBase64Audio = async (base64: string, volume = 1.0) => {
  try {
    const audio = new Audio(`data:audio/wav;base64,${base64}`);
    audio.volume = volume;
    await audio.play();
  } catch (e) {
    console.error("Playback error", e);
  }
};
