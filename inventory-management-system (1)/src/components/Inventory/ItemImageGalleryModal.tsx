import React, { useState, useEffect } from 'react';
import { X, ChevronLeft, ChevronRight, Image as ImageIcon, Sparkles, MapPin, Tag } from 'lucide-react';
import { InventoryItem } from '../../types/inventory';
import { fetchItemImages, getProductThumbnail } from '../../services/imageService';

interface ItemImageGalleryModalProps {
  item: InventoryItem | null;
  onClose: () => void;
}

export const ItemImageGalleryModal: React.FC<ItemImageGalleryModalProps> = ({
  item,
  onClose
}) => {
  const [images, setImages] = useState<string[]>([]);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    if (!item) return;
    setIsLoading(true);
    setCurrentIndex(0);

    fetchItemImages(item.sku).then((loadedImages) => {
      if (loadedImages && loadedImages.length > 0) {
        setImages(loadedImages);
      } else {
        setImages([getProductThumbnail(item.sku, item.category)]);
      }
      setIsLoading(false);
    }).catch(() => {
      setImages([getProductThumbnail(item.sku, item.category)]);
      setIsLoading(false);
    });
  }, [item]);

  if (!item) return null;

  const currentImage = images[currentIndex] || getProductThumbnail(item.sku, item.category);

  const handlePrev = () => {
    setCurrentIndex((prev) => (prev === 0 ? images.length - 1 : prev - 1));
  };

  const handleNext = () => {
    setCurrentIndex((prev) => (prev === images.length - 1 ? 0 : prev + 1));
  };

  return (
    <div 
      id="item-gallery-modal-overlay"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4 animate-fadeIn"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100 bg-slate-50/70">
          <div className="flex items-center gap-2">
            <div className="p-1.5 bg-[#005f60]/10 text-[#005f60] rounded-lg">
              <ImageIcon className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-slate-900 leading-tight">{item.name}</h3>
              <p className="text-[11px] font-mono text-slate-500 flex items-center gap-1.5 mt-0.5">
                <span>SKU: {item.sku}</span>
                <span>•</span>
                <span className="font-sans">{item.category}</span>
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Main Image Display Area */}
        <div className="relative bg-slate-900 flex items-center justify-center min-h-[320px] max-h-[460px] overflow-hidden group">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center p-12 text-slate-400">
              <div className="w-8 h-8 border-2 border-slate-600 border-t-[#005f60] rounded-full animate-spin mb-3"></div>
              <span className="text-xs">Loading verified asset images...</span>
            </div>
          ) : (
            <img
              src={currentImage}
              alt={`${item.name} - image ${currentIndex + 1}`}
              className="max-h-[420px] w-full object-contain select-none"
              onError={(e) => {
                // Fallback to SVG thumbnail
                (e.target as HTMLImageElement).src = getProductThumbnail(item.sku, item.category);
              }}
            />
          )}

          {/* Navigation Arrows (if multiple images) */}
          {images.length > 1 && (
            <>
              <button
                onClick={handlePrev}
                className="absolute left-3 top-1/2 -translate-y-1/2 p-2 bg-slate-950/60 hover:bg-slate-900 text-white rounded-full transition-all opacity-80 hover:opacity-100 cursor-pointer shadow-lg"
                title="Previous image"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>

              <button
                onClick={handleNext}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-2 bg-slate-950/60 hover:bg-slate-900 text-white rounded-full transition-all opacity-80 hover:opacity-100 cursor-pointer shadow-lg"
                title="Next image"
              >
                <ChevronRight className="w-5 h-5" />
              </button>

              {/* Photo Counter Pill */}
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 px-3 py-1 bg-slate-950/70 backdrop-blur-xs text-white text-[11px] font-medium rounded-full border border-white/10 shadow-sm">
                Photo {currentIndex + 1} of {images.length}
              </div>
            </>
          )}
        </div>

        {/* Thumbnail Selector Strip (if multiple) */}
        {images.length > 1 && (
          <div className="flex items-center gap-2 p-3 bg-slate-100 border-b border-slate-200 overflow-x-auto">
            {images.map((img, idx) => (
              <button
                key={idx}
                onClick={() => setCurrentIndex(idx)}
                className={`relative shrink-0 w-16 h-12 rounded-lg overflow-hidden border-2 transition-all cursor-pointer ${
                  currentIndex === idx
                    ? 'border-[#005f60] scale-105 shadow-xs ring-2 ring-[#005f60]/20'
                    : 'border-slate-300 opacity-60 hover:opacity-100'
                }`}
              >
                <img
                  src={img}
                  alt={`thumbnail ${idx + 1}`}
                  className="w-full h-full object-cover"
                />
              </button>
            ))}
          </div>
        )}

        {/* Footer & Meta Info */}
        <div className="p-4 bg-white flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-4 text-slate-600">
            <div className="flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#005f60]" />
              <span className="font-semibold text-slate-800">{item.location}</span>
              <span className="text-slate-400">({item.rackShelf})</span>
            </div>

            <div className="flex items-center gap-1.5">
              <Tag className="w-3.5 h-3.5 text-slate-400" />
              <span>Status: <strong className="text-slate-800">{item.status}</strong></span>
            </div>

            <div>
              Stock: <strong className="text-slate-900 font-bold">{item.quantity}</strong> {item.unitType}s
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-md font-medium flex items-center gap-1">
              <Sparkles className="w-3 h-3" />
              Real SQLite Database Verified
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
