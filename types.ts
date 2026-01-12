export enum AppView {
  DASHBOARD = 'DASHBOARD',
  CHAT = 'CHAT',
  MEDIA = 'MEDIA',
  LIVE = 'LIVE',
}

export enum ChatMode {
  FAST = 'FAST',
  THINKING = 'THINKING',
  SEARCH = 'SEARCH',
  MAPS = 'MAPS',
  IMAGE = 'IMAGE',
  VIDEO = 'VIDEO',
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  isThinking?: boolean;
  groundingUrls?: Array<{ title: string; uri: string }>;
  imageUri?: string;
  videoUri?: string;
}

export enum ImageAspectRatio {
  SQUARE = '1:1',
  PORTRAIT = '3:4',
  LANDSCAPE = '4:3',
  WIDE = '16:9',
  MOBILE = '9:16',
  CINEMATIC = '21:9'
}

export enum ImageSize {
  ONE_K = '1K',
  TWO_K = '2K',
  FOUR_K = '4K'
}

export enum MediaType {
  IMAGE_GEN = 'IMAGE_GEN',
  IMAGE_EDIT = 'IMAGE_EDIT',
  VIDEO_GEN = 'VIDEO_GEN'
}