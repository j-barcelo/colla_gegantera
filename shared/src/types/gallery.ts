export interface GalleryUploader {
  id: number;
  name: string;
  surname?: string | null;
}

export interface GalleryPhoto {
  id: number;
  image: string;
  thumbnail?: string | null;
  taken_at: string;
  year: number;
  uploader?: GalleryUploader | null;
  created_at?: string | null;
}

export interface GalleryListResponse {
  data: GalleryPhoto[];
  available_years: number[];
}

export interface GalleryUploadResponse {
  message: string;
  data: GalleryPhoto;
}
