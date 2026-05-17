/** Типи для системи колекцій */

export interface CollectionItem {
  _id: string;
  userId: string;
  name: string;
  description: string;
  tags: string[];
  objects: any; // Fabric.js serialized objects
  objectCount: number;
  thumbnailUrl: string;
  canvasWidth?: number;
  canvasHeight?: number;
  isGroup: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CollectionListResponse {
  collections: CollectionItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    pages: number;
  };
}

export interface CreateCollectionPayload {
  name: string;
  description?: string;
  tags?: string[];
  objects: any;
  thumbnail?: string; // base64
  canvasWidth?: number;
  canvasHeight?: number;
  isGroup?: boolean;
}

export interface UpdateCollectionPayload {
  name?: string;
  description?: string;
  tags?: string[];
  objects?: any;
  thumbnail?: string;
}
