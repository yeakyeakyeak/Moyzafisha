import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { eventRequestsApi } from '../api';
import { useAuthStore } from '../store/authStore';
import Card, { CardContent, CardHeader } from '../components/ui/Card';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import { MapContainer, TileLayer, Marker, useMapEvents } from 'react-leaflet';
import { MapPin, Upload, X, ArrowLeft, Calendar, Image } from 'lucide-react';
import L from 'leaflet';

// Fix Leaflet default icon
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

interface LocationPickerProps {
  position: [number, number] | null;
  onPositionChange: (pos: [number, number]) => void;
}

function LocationPicker({ position, onPositionChange }: LocationPickerProps) {
  useMapEvents({
    click(e) {
      onPositionChange([e.latlng.lat, e.latlng.lng]);
    },
  });

  return position ? <Marker position={position} /> : null;
}

export default function CreateRequestPage() {
  const navigate = useNavigate();
  const { user } = useAuthStore();

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    date: '',
    time: '',
    address: '',
    price: '',
    tickets_count: '',
    category: '',
  });
  const [position, setPosition] = useState<[number, number] | null>(null);
  const [documents, setDocuments] = useState<File[]>([]);
  const [photos, setPhotos] = useState<File[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user || (user.role !== 'organizer' && user.role !== 'admin')) {
      navigate('/');
    }
  }, [user, navigate]);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleDocumentChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const newFiles = Array.from(e.target.files);
      setDocuments([...documents, ...newFiles].slice(0, 5));
    }
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const newFiles = Array.from(e.target.files);
      setPhotos([...photos, ...newFiles].slice(0, 10));
    }
  };

  const removeDocument = (index: number) => {
    setDocuments(documents.filter((_, i) => i !== index));
  };

  const removePhoto = (index: number) => {
    setPhotos(photos.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!position) {
      setError('Пожалуйста, выберите место на карте');
      return;
    }

    if (!formData.date || !formData.time) {
      setError('Пожалуйста, укажите дату и время');
      return;
    }

    setIsLoading(true);

    try {
      const data = new FormData();
      data.append('title', formData.title);
      data.append('description', formData.description);
      data.append('date', `${formData.date}T${formData.time}`);
      data.append('latitude', position[0].toString());
      data.append('longitude', position[1].toString());
      data.append('address', formData.address);
      data.append('price', formData.price || '0');
      data.append('tickets_count', formData.tickets_count || '0');
      data.append('category', formData.category);

      documents.forEach((file) => {
        data.append('documents', file);
      });

      photos.forEach((file) => {
        data.append('photos', file);
      });

      await eventRequestsApi.create(data);
      navigate('/profile');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Ошибка создания заявки');
    } finally {
      setIsLoading(false);
    }
  };

  const categories = [
    'Концерт',
    'Фестиваль',
    'Выставка',
    'Мастер-класс',
    'Спорт',
    'Конференция',
    'Театр',
    'Другое',
  ];

  // Default center (Moscow)
  const defaultCenter: [number, number] = [55.7558, 37.6173];

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Back Button */}
      <button
        onClick={() => navigate(-1)}
        className="flex items-center gap-2 text-slate-600 hover:text-slate-900 mb-6 transition-colors"
      >
        <ArrowLeft className="w-5 h-5" />
        Назад
      </button>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-primary-100 rounded-lg flex items-center justify-center">
              <Calendar className="w-5 h-5 text-primary-600" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">Заявка на мероприятие</h1>
              <p className="text-sm text-slate-500">
                Заполните форму для создания заявки на проведение мероприятия
              </p>
            </div>
          </div>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-600">
                {error}
              </div>
            )}

            {/* Basic Info */}
            <div className="space-y-4">
              <h3 className="font-medium text-slate-900">Основная информация</h3>

              <Input
                label="Название мероприятия"
                name="title"
                value={formData.title}
                onChange={handleChange}
                placeholder="Например: Музыкальный фестиваль"
                required
              />

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">
                  Описание
                </label>
                <textarea
                  name="description"
                  value={formData.description}
                  onChange={handleChange}
                  placeholder="Подробное описание мероприятия..."
                  rows={4}
                  className="w-full px-4 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-200 focus:border-primary-500 resize-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">
                  Категория
                </label>
                <select
                  name="category"
                  value={formData.category}
                  onChange={handleChange}
                  className="w-full px-4 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-200 focus:border-primary-500"
                >
                  <option value="">Выберите категорию</option>
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Date & Time */}
            <div className="space-y-4">
              <h3 className="font-medium text-slate-900">Дата и время</h3>
              <div className="grid grid-cols-2 gap-4">
                <Input
                  label="Дата"
                  type="date"
                  name="date"
                  value={formData.date}
                  onChange={handleChange}
                  required
                />
                <Input
                  label="Время"
                  type="time"
                  name="time"
                  value={formData.time}
                  onChange={handleChange}
                  required
                />
              </div>
            </div>

            {/* Location */}
            <div className="space-y-4">
              <h3 className="font-medium text-slate-900">Место проведения</h3>
              <Input
                label="Адрес"
                name="address"
                value={formData.address}
                onChange={handleChange}
                placeholder="Улица, дом, город"
              />
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">
                  Выберите место на карте
                </label>
                <div className="h-64 rounded-lg overflow-hidden border border-slate-300">
                  <MapContainer
                    center={position || defaultCenter}
                    zoom={12}
                    style={{ height: '100%', width: '100%' }}
                  >
                    <TileLayer
                      attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                      url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    />
                    <LocationPicker position={position} onPositionChange={setPosition} />
                  </MapContainer>
                </div>
                {position && (
                  <p className="text-sm text-slate-500 mt-2 flex items-center gap-1">
                    <MapPin className="w-4 h-4" />
                    Координаты: {position[0].toFixed(6)}, {position[1].toFixed(6)}
                  </p>
                )}
              </div>
            </div>

            {/* Tickets */}
            <div className="space-y-4">
              <h3 className="font-medium text-slate-900">Билеты</h3>
              <div className="grid grid-cols-2 gap-4">
                <Input
                  label="Цена билета (руб.)"
                  type="number"
                  name="price"
                  value={formData.price}
                  onChange={handleChange}
                  placeholder="0 - бесплатно"
                  min="0"
                />
                <Input
                  label="Количество билетов"
                  type="number"
                  name="tickets_count"
                  value={formData.tickets_count}
                  onChange={handleChange}
                  placeholder="100"
                  min="1"
                />
              </div>
            </div>

            {/* Photos */}
            <div className="space-y-4">
              <h3 className="font-medium text-slate-900">Фотографии мероприятия</h3>
              <div>
                <label className="block">
                  <div className="border-2 border-dashed border-slate-300 rounded-lg p-6 text-center cursor-pointer hover:border-primary-400 transition-colors">
                    <Image className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                    <p className="text-sm text-slate-600">
                      Загрузите фотографии для афиши
                    </p>
                    <p className="text-xs text-slate-400 mt-1">
                      JPG, PNG, GIF (макс. 10 фото)
                    </p>
                  </div>
                  <input
                    type="file"
                    multiple
                    accept=".jpg,.jpeg,.png,.gif"
                    onChange={handlePhotoChange}
                    className="hidden"
                  />
                </label>
                {photos.length > 0 && (
                  <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {photos.map((file, index) => (
                      <div key={index} className="relative group">
                        <img
                          src={URL.createObjectURL(file)}
                          alt={file.name}
                          className="w-full h-24 object-cover rounded-lg"
                        />
                        <button
                          type="button"
                          onClick={() => removePhoto(index)}
                          className="absolute top-1 right-1 p-1 bg-red-500 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Documents */}
            <div className="space-y-4">
              <h3 className="font-medium text-slate-900">Документы (необязательно)</h3>
              <div>
                <label className="block">
                  <div className="border-2 border-dashed border-slate-300 rounded-lg p-6 text-center cursor-pointer hover:border-primary-400 transition-colors">
                    <Upload className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                    <p className="text-sm text-slate-600">
                      Загрузите разрешительные документы
                    </p>
                    <p className="text-xs text-slate-400 mt-1">
                      PDF, DOC (макс. 5 файлов)
                    </p>
                  </div>
                  <input
                    type="file"
                    multiple
                    accept=".pdf,.doc,.docx"
                    onChange={handleDocumentChange}
                    className="hidden"
                  />
                </label>
                {documents.length > 0 && (
                  <div className="mt-4 space-y-2">
                    {documents.map((file, index) => (
                      <div
                        key={index}
                        className="flex items-center justify-between p-3 bg-slate-50 rounded-lg"
                      >
                        <span className="text-sm text-slate-700 truncate">{file.name}</span>
                        <button
                          type="button"
                          onClick={() => removeDocument(index)}
                          className="text-slate-400 hover:text-red-600"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Submit */}
            <div className="flex gap-3 pt-4 border-t border-slate-200">
              <Button
                type="button"
                variant="outline"
                onClick={() => navigate(-1)}
                className="flex-1"
              >
                Отмена
              </Button>
              <Button type="submit" className="flex-1" isLoading={isLoading}>
                Отправить заявку
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
