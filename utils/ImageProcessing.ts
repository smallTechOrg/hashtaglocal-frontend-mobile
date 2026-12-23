/**
 * Formats location string from location data
 * @param location - Location object from the API
 * @returns Formatted location string
 */
export const formatLocationString = (location: any): string | undefined => {
    if (!location) return undefined;

    return `${location.address || ''}${location.colloquialName ? `, ${location.colloquialName}` : ''} Lat: ${location.lat || 'N/A'}°N Long: ${location.lng || 'N/A'}°E`.trim();
};
