import React, { useState, useEffect } from 'react';
import { X, ExternalLink } from 'lucide-react';
import apiService from '../../services/api';

const DashboardBanners = () => {
  const [banners, setBanners] = useState([]);
  const [dismissedBanners, setDismissedBanners] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchBanners();
    const dismissed = JSON.parse(localStorage.getItem('dismissedBanners') || '[]');
    setDismissedBanners(dismissed);
  }, []);

  const fetchBanners = async () => {
    try {
      setLoading(true);
      const result = await apiService.getUserDashboardBanners();
      setBanners(result.data?.banners || []);
    } catch (error) {
      console.error('Error fetching banners:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDismiss = (bannerId) => {
    const newDismissed = [...dismissedBanners, bannerId];
    setDismissedBanners(newDismissed);
    localStorage.setItem('dismissedBanners', JSON.stringify(newDismissed));
  };

  const visibleBanners = banners.filter(banner => !dismissedBanners.includes(banner.id));

  if (loading || visibleBanners.length === 0) {
    return null;
  }

  return (
    <div className="space-y-4 mb-6">
      {visibleBanners.map((banner) => (
        <div
          key={banner.id}
          className="relative bg-gradient-to-r from-blue-500 to-blue-600 rounded-lg shadow-lg overflow-hidden"
        >
          <div className="p-6 text-white">
            <button
              onClick={() => handleDismiss(banner.id)}
              className="absolute top-4 right-4 p-1 hover:bg-white/20 rounded-full transition-colors"
              aria-label="Dismiss banner"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="pr-8">
              <h3 className="text-xl font-bold mb-2">{banner.title}</h3>
              
              {banner.subtitle && (
                <p className="text-blue-100 mb-3">{banner.subtitle}</p>
              )}
              
              {banner.description && (
                <p className="text-blue-50 text-sm mb-4">{banner.description}</p>
              )}

              {banner.ctaText && banner.linkUrl && (
                <a
                  href={banner.linkUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2 bg-white text-blue-600 rounded-lg font-medium hover:bg-blue-50 transition-colors"
                >
                  {banner.ctaText}
                  <ExternalLink className="w-4 h-4" />
                </a>
              )}
            </div>

            {banner.imageUrl && (
              <div className="mt-4">
                <img
                  src={banner.imageUrl}
                  alt={banner.title}
                  className="rounded-lg max-h-48 object-cover"
                  onError={(e) => {
                    e.target.style.display = 'none';
                  }}
                />
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
};

export default DashboardBanners;
