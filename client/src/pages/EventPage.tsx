import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { eventsApi, ticketsApi } from '../api';
import { useAuthStore } from '../store/authStore';
import type { Event } from '../types';
import Card, { CardContent } from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import { Calendar, MapPin, Users, User, ArrowLeft, Ticket } from 'lucide-react';
import { format } from 'date-fns';
import { ru } from 'date-fns/locale';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import L from 'leaflet';

// Fix Leaflet default icon
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

export default function EventPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { isAuthenticated, user } = useAuthStore();
  
  const [event, setEvent] = useState<Event | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isPurchasing, setIsPurchasing] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (id) {
      loadEvent(parseInt(id));
    }
  }, [id]);

  const loadEvent = async (eventId: number) => {
    try {
      const response = await eventsApi.getOne(eventId);
      setEvent(response.data);
    } catch (error) {
      console.error('Error loading event:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handlePurchase = async () => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }

    if (!event) return;

    setIsPurchasing(true);
    setError('');

    try {
      await ticketsApi.purchase(event.id);
      setShowSuccessModal(true);
      loadEvent(event.id);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Ошибка покупки билета');
    } finally {
      setIsPurchasing(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  if (!event) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-16 text-center">
        <h2 className="text-2xl font-bold text-slate-900 mb-4">Мероприятие не найдено</h2>
        <Button onClick={() => navigate('/')}>Вернуться на главную</Button>
      </div>
    );
  }

  const ticketsAvailable = event.tickets_count - event.tickets_sold;
  const formattedDate = format(new Date(event.date), "d MMMM yyyy 'в' HH:mm", { locale: ru });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Back Button */}
      <button
        onClick={() => navigate(-1)}
        className="flex items-center gap-2 text-slate-600 hover:text-slate-900 mb-6 transition-colors"
      >
        <ArrowLeft className="w-5 h-5" />
        Назад
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-6">
          {/* Header */}
          <div>
            <div className="flex items-center gap-3 mb-4">
              {event.category && <Badge variant="info">{event.category}</Badge>}
              <Badge variant={ticketsAvailable > 0 ? 'success' : 'danger'}>
                {ticketsAvailable > 0 ? `${ticketsAvailable} билетов` : 'Распродано'}
              </Badge>
            </div>
            <h1 className="text-3xl font-bold text-slate-900 mb-4">{event.title}</h1>
          </div>

          {/* Image/Placeholder */}
          <div className="aspect-video bg-gradient-to-br from-primary-100 to-primary-200 rounded-xl flex items-center justify-center">
            <Calendar className="w-24 h-24 text-primary-600" />
          </div>

          {/* Description */}
          <Card>
            <CardContent>
              <h2 className="text-xl font-semibold text-slate-900 mb-4">Описание</h2>
              <p className="text-slate-600 leading-relaxed whitespace-pre-wrap">
                {event.description || 'Описание отсутствует'}
              </p>
            </CardContent>
          </Card>

          {/* Map */}
          <Card>
            <CardContent>
              <h2 className="text-xl font-semibold text-slate-900 mb-4">Место проведения</h2>
              {event.address && (
                <p className="text-slate-600 mb-4 flex items-center gap-2">
                  <MapPin className="w-5 h-5 text-primary-600" />
                  {event.address}
                </p>
              )}
              <div className="h-64 rounded-lg overflow-hidden">
                <MapContainer
                  center={[Number(event.latitude), Number(event.longitude)]}
                  zoom={15}
                  style={{ height: '100%', width: '100%' }}
                >
                  <TileLayer
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  />
                  <Marker position={[Number(event.latitude), Number(event.longitude)]}>
                    <Popup>{event.title}</Popup>
                  </Marker>
                </MapContainer>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Purchase Card */}
          <Card className="sticky top-24">
            <CardContent className="space-y-4">
              <div className="text-3xl font-bold text-slate-900">
                {event.price > 0 ? `${event.price} руб.` : 'Бесплатно'}
              </div>

              <div className="space-y-3 py-4 border-y border-slate-100">
                <div className="flex items-center gap-3 text-slate-600">
                  <Calendar className="w-5 h-5 text-primary-600" />
                  <span>{formattedDate}</span>
                </div>
                <div className="flex items-center gap-3 text-slate-600">
                  <Users className="w-5 h-5 text-primary-600" />
                  <span>
                    {ticketsAvailable > 0
                      ? `Осталось ${ticketsAvailable} из ${event.tickets_count}`
                      : 'Все билеты проданы'}
                  </span>
                </div>
                {event.organizer_name && (
                  <div className="flex items-center gap-3 text-slate-600">
                    <User className="w-5 h-5 text-primary-600" />
                    <span>{event.organizer_name}</span>
                  </div>
                )}
              </div>

              {error && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-600">
                  {error}
                </div>
              )}

              <Button
                onClick={handlePurchase}
                className="w-full"
                size="lg"
                disabled={ticketsAvailable <= 0}
                isLoading={isPurchasing}
              >
                <Ticket className="w-5 h-5 mr-2" />
                {ticketsAvailable > 0 ? 'Купить билет' : 'Билеты распроданы'}
              </Button>

              {!isAuthenticated && (
                <p className="text-sm text-slate-500 text-center">
                  Для покупки необходимо войти в аккаунт
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Success Modal */}
      <Modal
        isOpen={showSuccessModal}
        onClose={() => setShowSuccessModal(false)}
        title="Билет куплен!"
      >
        <div className="text-center">
          <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <Ticket className="w-8 h-8 text-green-600" />
          </div>
          <p className="text-slate-600 mb-6">
            Билет успешно куплен! Вы можете посмотреть его в разделе "Мои билеты".
          </p>
          <div className="flex gap-3 justify-center">
            <Button variant="outline" onClick={() => setShowSuccessModal(false)}>
              Закрыть
            </Button>
            <Button onClick={() => navigate('/tickets')}>
              Мои билеты
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
