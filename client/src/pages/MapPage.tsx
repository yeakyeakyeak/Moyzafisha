import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { eventsApi } from '../api';
import type { Event } from '../types';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import { Calendar, MapPin, Users } from 'lucide-react';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import { format } from 'date-fns';
import { ru } from 'date-fns/locale';
import L from 'leaflet';

// Fix Leaflet default icon
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

// Component to handle user location
function LocationMarker() {
  const [position, setPosition] = useState<[number, number] | null>(null);
  const map = useMap();

  useEffect(() => {
    map.locate().on('locationfound', (e) => {
      setPosition([e.latlng.lat, e.latlng.lng]);
      map.flyTo(e.latlng, 13);
    });
  }, [map]);

  return position === null ? null : (
    <Marker
      position={position}
      icon={L.divIcon({
        className: 'user-location-marker',
        html: '<div class="w-4 h-4 bg-blue-500 rounded-full border-2 border-white shadow-lg"></div>',
        iconSize: [16, 16],
      })}
    >
      <Popup>Вы здесь</Popup>
    </Marker>
  );
}

export default function MapPage() {
  const navigate = useNavigate();
  const [events, setEvents] = useState<Event[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null);

  useEffect(() => {
    loadEvents();
  }, []);

  const loadEvents = async () => {
    try {
      const response = await eventsApi.getAll();
      setEvents(response.data);
    } catch (error) {
      console.error('Error loading events:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const formatEventDate = (dateString: string) => {
    return format(new Date(dateString), 'd MMMM, HH:mm', { locale: ru });
  };

  // Default center (Moscow)
  const defaultCenter: [number, number] = [55.7558, 37.6173];

  if (isLoading) {
    return (
      <div className="h-[calc(100vh-64px)] flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  return (
    <div className="h-[calc(100vh-64px)] relative">
      <MapContainer
        center={defaultCenter}
        zoom={11}
        style={{ height: '100%', width: '100%' }}
        className="z-0"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <LocationMarker />

        {events.map((event) => (
          <Marker
            key={event.id}
            position={[Number(event.latitude), Number(event.longitude)]}
            eventHandlers={{
              click: () => setSelectedEvent(event),
            }}
          >
            <Popup>
              <div className="min-w-[200px]">
                <h3 className="font-semibold text-slate-900 mb-1">{event.title}</h3>
                <p className="text-sm text-slate-500 mb-2">{formatEventDate(event.date)}</p>
                <Button size="sm" onClick={() => navigate(`/events/${event.id}`)}>
                  Подробнее
                </Button>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>

      {/* Event List Sidebar */}
      <div className="absolute top-4 left-4 z-[1000] w-80 max-h-[calc(100vh-100px)] bg-white rounded-xl shadow-lg overflow-hidden">
        <div className="p-4 border-b border-slate-200">
          <h2 className="font-semibold text-slate-900">
            Мероприятия на карте ({events.length})
          </h2>
        </div>
        <div className="overflow-y-auto max-h-[400px]">
          {events.length === 0 ? (
            <div className="p-4 text-center text-slate-500">
              Нет мероприятий для отображения
            </div>
          ) : (
            events.map((event) => (
              <div
                key={event.id}
                className={`p-4 border-b border-slate-100 cursor-pointer hover:bg-slate-50 transition-colors ${
                  selectedEvent?.id === event.id ? 'bg-primary-50' : ''
                }`}
                onClick={() => {
                  setSelectedEvent(event);
                }}
              >
                <div className="flex items-start justify-between mb-2">
                  <h3 className="font-medium text-slate-900 line-clamp-1">{event.title}</h3>
                  {event.category && (
                    <Badge variant="info" className="ml-2 flex-shrink-0">
                      {event.category}
                    </Badge>
                  )}
                </div>
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-sm text-slate-500">
                    <Calendar className="w-4 h-4" />
                    <span>{formatEventDate(event.date)}</span>
                  </div>
                  {event.address && (
                    <div className="flex items-center gap-2 text-sm text-slate-500">
                      <MapPin className="w-4 h-4" />
                      <span className="line-clamp-1">{event.address}</span>
                    </div>
                  )}
                  <div className="flex items-center gap-2 text-sm text-slate-500">
                    <Users className="w-4 h-4" />
                    <span>{event.tickets_count - event.tickets_sold} билетов</span>
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between">
                  <span className="font-semibold text-slate-900">
                    {event.price > 0 ? `${event.price} руб.` : 'Бесплатно'}
                  </span>
                  <Button size="sm" onClick={() => navigate(`/events/${event.id}`)}>
                    Подробнее
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
