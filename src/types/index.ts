export interface FileEntry {
  id: string;
  file: File;
  fileName: string;
  status: ConversionStatus;
  fileSize: number;
  imageWidth: number;
  imageHeight: number;
  pixelFormat: string;
  colorSpace: string;
  isHDR: boolean;
  thumbnailUrl?: string;
  downloadUrl?: string;
  errorMessage?: string;
}

export type ConversionStatus =
  | 'queued'
  | 'analyzing'
  | 'converting'
  | 'done'
  | 'error'
  | 'cancelled';

export interface ImageInfo {
  width: number;
  height: number;
  pixelFormat: string;
  colorSpace: string;
  isHDR: boolean;
}

export type ViewMode = 'list' | 'thumbnail';

// Worker message types
export interface WorkerMessageInit {
  type: 'init';
}

export interface WorkerMessageGetInfo {
  type: 'getInfo';
  id: string;
  buffer: ArrayBuffer;
  ext: string;
}

export interface WorkerMessageConvert {
  type: 'convert';
  id: string;
  buffer: ArrayBuffer;
  ext: string;
  sdrQuality: number;
  gainMapQuality: number;
}

export interface WorkerMessageCancel {
  type: 'cancel';
}

export type WorkerInMessage =
  | WorkerMessageInit
  | WorkerMessageGetInfo
  | WorkerMessageConvert
  | WorkerMessageCancel;

export interface WorkerMessageReady {
  type: 'ready';
  /** Whether WASM initialisation succeeded. */
  ok: boolean;
  /** Human-readable error when `ok` is false. */
  error?: string;
}

export interface WorkerMessageInfoResult {
  type: 'info';
  id: string;
  result: ImageInfo | { error: string };
}

export interface WorkerMessageConvertResult {
  type: 'convertResult';
  id: string;
  result: ArrayBuffer | { error: string };
}

export interface WorkerMessageProgress {
  type: 'progress';
  id: string;
  percent: number;
}

export type WorkerOutMessage =
  | WorkerMessageReady
  | WorkerMessageInfoResult
  | WorkerMessageConvertResult
  | WorkerMessageProgress;
