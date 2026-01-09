
export enum ImageSize {
  K1 = '1K',
  K2 = '2K',
  K4 = '4K'
}

export enum AspectRatio {
  S1_1 = '1:1',
  S3_4 = '3:4',
  S4_3 = '4:3',
  S9_16 = '9:16',
  S16_9 = '16:9'
}

export interface Preset {
  id: string;
  name: string;
  prompt: string;
}

export interface GenerationHistory {
  id: string;
  url: string;
  prompt: string;
  timestamp: number;
}
