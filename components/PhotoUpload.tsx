import React from 'react';
import { TravelPhoto, PhotoMetadata } from '../types.ts';

const loadExif = () => import('https://esm.sh/exif-js');

export const PhotoUpload: React.FC<{ onPhotosSelected: (photos: TravelPhoto[]) => void; disabled: boolean }> = ({ onPhotosSelected, disabled }) => {
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []) as File[];
    if (files.length === 0) return;

    const EXIF = await loadExif();

    const loadedPhotos: TravelPhoto[] = await Promise.all(
      files.map((file: File) => new Promise<TravelPhoto>((resolve) => {
        const reader = new FileReader();
        reader.onload = (e) => {
          const result = e.target?.result as string;
          const base64 = result.split(',')[1];
          let metadata: PhotoMetadata = {};
          try {
            (EXIF.default || EXIF).getData(file as any, function(this: any) {
              const allMetaData = (EXIF.default || EXIF).getAllTags(this);
              if (allMetaData) {
                if (allMetaData.GPSLatitude && allMetaData.GPSLongitude) {
                  const lat = allMetaData.GPSLatitude[0] + allMetaData.GPSLatitude[1]/60 + allMetaData.GPSLatitude[2]/3600;
                  const lng = allMetaData.GPSLongitude[0] + allMetaData.GPSLongitude[1]/60 + allMetaData.GPSLongitude[2]/3600;
                  metadata.lat = allMetaData.GPSLatitudeRef === 'S' ? -lat : lat;
                  metadata.lng = allMetaData.GPSLongitudeRef === 'W' ? -lng : lng;
                }
                metadata.dateTime = allMetaData.DateTimeOriginal || allMetaData.DateTime;
                metadata.make = allMetaData.Make;
              }
              resolve({
                id: Math.random().toString(36).substr(2, 9),
                url: result,
                base64,
                mimeType: file.type,
                metadata
              });
            });
          } catch (err) {
            resolve({
              id: Math.random().toString(36).substr(2, 9),
              url: result,
              base64,
              mimeType: file.type,
              metadata: {}
            });
          }
        };
        reader.readAsDataURL(file);
      }))
    );
    onPhotosSelected(loadedPhotos);
  };

  return (
    <div className="w-full max-w-2xl mx-auto">
      <label className={`flex flex-col items-center justify-center w-full h-72 border-2 border-dashed rounded-[3rem] cursor-pointer transition-all ${disabled ? 'border-zinc-900 bg-zinc-900/50 cursor-not-allowed' : 'border-zinc-800 bg-zinc-900/40 hover:bg-zinc-800/60 hover:border-zinc-600 shadow-2xl'}`}>
        <div className="flex flex-col items-center justify-center pt-5 pb-6">
          <div className="w-16 h-16 mb-6 rounded-full bg-indigo-500/10 flex items-center justify-center">
            <svg className="w-8 h-8 text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M12 4v16m8-8H4" />
            </svg>
          </div>
          <p className="mb-2 text-xl font-serif italic text-zinc-200">Import Life Memories</p>
          <p className="text-[10px] uppercase tracking-widest text-zinc-500">Supports JPG, PNG with Metadata Tracking</p>
        </div>
        <input type="file" multiple accept="image/*" className="hidden" onChange={handleFileChange} disabled={disabled} />
      </label>
    </div>
  );
};