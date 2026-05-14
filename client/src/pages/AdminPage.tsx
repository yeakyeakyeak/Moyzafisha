import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { eventRequestsApi, eventsApi, usersApi } from '../api';
import type { EventRequest, Event, User } from '../types';
import Card, { CardContent, CardHeader } from '../components/ui/Card';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import Modal from '../components/ui/Modal';
import Input from '../components/ui/Input';
import { Users, Calendar, FileText, Check, X, Trash2, Edit2, Download, Eye, Image, MapPin } from 'lucide-react';
import { format } from 'date-fns';
import { ru } from 'date-fns/locale';

type Tab = 'requests' | 'events' | 'users';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

export default function AdminPage() {
  const navigate = useNavigate();
  const { user } = useAuthStore();

  const [activeTab, setActiveTab] = useState<Tab>('requests');
  const [requests, setRequests] = useState<EventRequest[]>([]);
  const [events, setEvents] = useState<Event[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  
  const [selectedRequest, setSelectedRequest] = useState<EventRequest | null>(null);
  const [viewingRequest, setViewingRequest] = useState<EventRequest | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => {
    if (!user || user.role !== 'admin') {
      navigate('/');
      return;
    }
    loadData();
  }, [user, navigate]);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [requestsRes, eventsRes, usersRes] = await Promise.all([
        eventRequestsApi.getAll(),
        eventsApi.getAllAdmin(),
        usersApi.getAll(),
      ]);
      setRequests(requestsRes.data);
      setEvents(eventsRes.data);
      setUsers(usersRes.data);
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleApprove = async (id: number) => {
    setIsProcessing(true);
    try {
      await eventRequestsApi.approve(id);
      setViewingRequest(null);
      loadData();
    } catch (error) {
      console.error('Error approving request:', error);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReject = async () => {
    if (!selectedRequest) return;
    setIsProcessing(true);
    try {
      await eventRequestsApi.reject(selectedRequest.id, rejectionReason);
      setSelectedRequest(null);
      setViewingRequest(null);
      setRejectionReason('');
      loadData();
    } catch (error) {
      console.error('Error rejecting request:', error);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDeleteEvent = async (id: number) => {
    if (!confirm('Вы уверены, что хотите удалить это мероприятие?')) return;
    try {
      await eventsApi.delete(id);
      loadData();
    } catch (error) {
      console.error('Error deleting event:', error);
    }
  };

  const handleUpdateUserRole = async (userId: number, role: string) => {
    try {
      await usersApi.updateRole(userId, role);
      loadData();
    } catch (error) {
      console.error('Error updating role:', error);
    }
  };

  const handleDeleteUser = async (id: number) => {
    if (!confirm('Вы уверены, что хотите удалить этого пользователя?')) return;
    try {
      await usersApi.delete(id);
      loadData();
    } catch (error) {
      console.error('Error deleting user:', error);
    }
  };

  const handleDownloadDocument = (docPath: string) => {
    const filename = docPath.split('/').pop();
    const link = document.createElement('a');
    link.href = `${API_URL}${docPath}`;
    link.download = filename || 'document';
    link.target = '_blank';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const getStatusBadge = (status: EventRequest['status']) => {
    switch (status) {
      case 'pending':
        return <Badge variant="warning">На рассмотрении</Badge>;
      case 'approved':
        return <Badge variant="success">Одобрено</Badge>;
      case 'rejected':
        return <Badge variant="danger">Отклонено</Badge>;
    }
  };

  const tabs = [
    { id: 'requests' as Tab, label: 'Заявки', icon: FileText, count: requests.filter(r => r.status === 'pending').length },
    { id: 'events' as Tab, label: 'Мероприятия', icon: Calendar, count: events.length },
    { id: 'users' as Tab, label: 'Пользователи', icon: Users, count: users.length },
  ];

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <h1 className="text-2xl font-bold text-slate-900 mb-8">Админ-панель</h1>

      {/* Tabs */}
      <div className="flex gap-2 mb-6 overflow-x-auto pb-2">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors whitespace-nowrap ${
              activeTab === tab.id
                ? 'bg-primary-600 text-white'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
            {tab.count > 0 && (
              <span className={`px-2 py-0.5 rounded-full text-xs ${
                activeTab === tab.id ? 'bg-primary-500' : 'bg-slate-200'
              }`}>
                {tab.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Content */}
      {activeTab === 'requests' && (
        <div className="space-y-4">
          {requests.length === 0 ? (
            <Card>
              <CardContent className="text-center py-12">
                <FileText className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                <p className="text-slate-500">Нет заявок</p>
              </CardContent>
            </Card>
          ) : (
            requests.map((request) => (
              <Card key={request.id}>
                <CardContent>
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        {getStatusBadge(request.status)}
                        {request.category && <Badge>{request.category}</Badge>}
                      </div>
                      <h3 className="font-semibold text-slate-900 mb-1">{request.title}</h3>
                      <p className="text-sm text-slate-600 mb-2 line-clamp-2">
                        {request.description?.substring(0, 100)}...
                      </p>
                      <div className="text-sm text-slate-500 space-y-1">
                        <p>Организатор: {request.organizer_name} ({request.organizer_email})</p>
                        <p>Дата: {format(new Date(request.date), 'd MMMM yyyy, HH:mm', { locale: ru })}</p>
                        <p>Цена: {request.price > 0 ? `${request.price} руб.` : 'Бесплатно'}</p>
                      </div>
                    </div>
                    <div className="flex gap-2 flex-wrap">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setViewingRequest(request)}
                      >
                        <Eye className="w-4 h-4 mr-1" />
                        Подробнее
                      </Button>
                      {request.status === 'pending' && (
                        <>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleApprove(request.id)}
                            isLoading={isProcessing}
                          >
                            <Check className="w-4 h-4 mr-1" />
                            Одобрить
                          </Button>
                          <Button
                            variant="danger"
                            size="sm"
                            onClick={() => setSelectedRequest(request)}
                          >
                            <X className="w-4 h-4 mr-1" />
                            Отклонить
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}

      {activeTab === 'events' && (
        <div className="space-y-4">
          {events.length === 0 ? (
            <Card>
              <CardContent className="text-center py-12">
                <Calendar className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                <p className="text-slate-500">Нет мероприятий</p>
              </CardContent>
            </Card>
          ) : (
            events.map((event) => (
              <Card key={event.id}>
                <CardContent>
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="flex gap-4 flex-1">
                      {event.image_url && (
                        <img
                          src={`${API_URL}${event.image_url}`}
                          alt={event.title}
                          className="w-20 h-20 object-cover rounded-lg flex-shrink-0"
                        />
                      )}
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <Badge variant={event.status === 'active' ? 'success' : 'default'}>
                            {event.status === 'active' ? 'Активно' : event.status === 'cancelled' ? 'Отменено' : 'Завершено'}
                          </Badge>
                          {event.category && <Badge>{event.category}</Badge>}
                        </div>
                        <h3 className="font-semibold text-slate-900 mb-1">{event.title}</h3>
                        <div className="text-sm text-slate-500 space-y-1">
                          <p>Организатор: {event.organizer_name}</p>
                          <p>Дата: {format(new Date(event.date), 'd MMMM yyyy, HH:mm', { locale: ru })}</p>
                          <p>Билетов: {event.tickets_sold} / {event.tickets_count}</p>
                        </div>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => navigate(`/events/${event.id}`)}
                      >
                        <Edit2 className="w-4 h-4 mr-1" />
                        Просмотр
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => handleDeleteEvent(event.id)}
                      >
                        <Trash2 className="w-4 h-4 mr-1" />
                        Удалить
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}

      {activeTab === 'users' && (
        <div className="space-y-4">
          {users.map((u) => (
            <Card key={u.id}>
              <CardContent>
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="flex-1">
                    <h3 className="font-semibold text-slate-900 mb-1">
                      {u.name || 'Без имени'}
                    </h3>
                    <p className="text-sm text-slate-600">{u.email}</p>
                    <p className="text-sm text-slate-500">
                      Регистрация: {format(new Date(u.created_at), 'd MMMM yyyy', { locale: ru })}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <select
                      value={u.role}
                      onChange={(e) => handleUpdateUserRole(u.id, e.target.value)}
                      className="px-3 py-1.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-200"
                      disabled={u.id === user?.id}
                    >
                      <option value="user">Пользователь</option>
                      <option value="organizer">Организатор</option>
                      <option value="admin">Администратор</option>
                    </select>
                    {u.id !== user?.id && (
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => handleDeleteUser(u.id)}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* View Request Modal */}
      <Modal
        isOpen={!!viewingRequest}
        onClose={() => setViewingRequest(null)}
        title="Детали заявки"
      >
        {viewingRequest && (
          <div className="space-y-6 max-h-[70vh] overflow-y-auto">
            {/* Status */}
            <div className="flex items-center gap-2">
              {getStatusBadge(viewingRequest.status)}
              {viewingRequest.category && <Badge>{viewingRequest.category}</Badge>}
            </div>

            {/* Title & Description */}
            <div>
              <h2 className="text-xl font-bold text-slate-900 mb-2">{viewingRequest.title}</h2>
              <p className="text-slate-600 whitespace-pre-wrap">{viewingRequest.description}</p>
            </div>

            {/* Organizer Info */}
            <div className="p-4 bg-slate-50 rounded-lg">
              <h4 className="font-medium text-slate-900 mb-2">Организатор</h4>
              <p className="text-sm text-slate-600">{viewingRequest.organizer_name}</p>
              <p className="text-sm text-slate-500">{viewingRequest.organizer_email}</p>
            </div>

            {/* Event Details */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-slate-500">Дата и время</p>
                <p className="font-medium">{format(new Date(viewingRequest.date), 'd MMMM yyyy, HH:mm', { locale: ru })}</p>
              </div>
              <div>
                <p className="text-sm text-slate-500">Цена</p>
                <p className="font-medium">{viewingRequest.price > 0 ? `${viewingRequest.price} руб.` : 'Бесплатно'}</p>
              </div>
              <div>
                <p className="text-sm text-slate-500">Количество билетов</p>
                <p className="font-medium">{viewingRequest.tickets_count}</p>
              </div>
              <div>
                <p className="text-sm text-slate-500">Адрес</p>
                <p className="font-medium">{viewingRequest.address || 'Не указан'}</p>
              </div>
            </div>

            {/* Location */}
            <div className="flex items-center gap-2 text-sm text-slate-500">
              <MapPin className="w-4 h-4" />
              Координаты: {viewingRequest.latitude}, {viewingRequest.longitude}
            </div>

            {/* Photos */}
            {viewingRequest.photos && viewingRequest.photos.length > 0 && (
              <div>
                <h4 className="font-medium text-slate-900 mb-3 flex items-center gap-2">
                  <Image className="w-4 h-4" />
                  Фотографии ({viewingRequest.photos.length})
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {viewingRequest.photos.map((photo, index) => (
                    <a
                      key={index}
                      href={`${API_URL}${photo}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block"
                    >
                      <img
                        src={`${API_URL}${photo}`}
                        alt={`Фото ${index + 1}`}
                        className="w-full h-24 object-cover rounded-lg hover:opacity-80 transition-opacity"
                      />
                    </a>
                  ))}
                </div>
              </div>
            )}

            {/* Documents */}
            {viewingRequest.documents && viewingRequest.documents.length > 0 && (
              <div>
                <h4 className="font-medium text-slate-900 mb-3 flex items-center gap-2">
                  <FileText className="w-4 h-4" />
                  Документы ({viewingRequest.documents.length})
                </h4>
                <div className="space-y-2">
                  {viewingRequest.documents.map((doc, index) => {
                    const filename = doc.split('/').pop() || `Документ ${index + 1}`;
                    return (
                      <div
                        key={index}
                        className="flex items-center justify-between p-3 bg-slate-50 rounded-lg"
                      >
                        <div className="flex items-center gap-2 flex-1 min-w-0">
                          <FileText className="w-4 h-4 text-slate-400 flex-shrink-0" />
                          <span className="text-sm text-slate-700 truncate">{filename}</span>
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleDownloadDocument(doc)}
                        >
                          <Download className="w-4 h-4 mr-1" />
                          Скачать
                        </Button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Rejection Reason */}
            {viewingRequest.status === 'rejected' && viewingRequest.rejection_reason && (
              <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
                <h4 className="font-medium text-red-800 mb-1">Причина отклонения</h4>
                <p className="text-sm text-red-600">{viewingRequest.rejection_reason}</p>
              </div>
            )}

            {/* Actions */}
            {viewingRequest.status === 'pending' && (
              <div className="flex gap-3 pt-4 border-t border-slate-200">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => handleApprove(viewingRequest.id)}
                  isLoading={isProcessing}
                >
                  <Check className="w-4 h-4 mr-1" />
                  Одобрить
                </Button>
                <Button
                  variant="danger"
                  className="flex-1"
                  onClick={() => {
                    setSelectedRequest(viewingRequest);
                  }}
                >
                  <X className="w-4 h-4 mr-1" />
                  Отклонить
                </Button>
              </div>
            )}

            {/* Close Button */}
            <div className="pt-2">
              <Button
                variant="outline"
                className="w-full"
                onClick={() => setViewingRequest(null)}
              >
                Закрыть
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Reject Modal */}
      <Modal
        isOpen={!!selectedRequest}
        onClose={() => {
          setSelectedRequest(null);
          setRejectionReason('');
        }}
        title="Отклонение заявки"
      >
        <div className="space-y-4">
          <p className="text-slate-600">
            Вы собираетесь отклонить заявку "{selectedRequest?.title}".
          </p>
          <Input
            label="Причина отклонения (необязательно)"
            value={rejectionReason}
            onChange={(e) => setRejectionReason(e.target.value)}
            placeholder="Укажите причину..."
          />
          <div className="flex gap-3 justify-end">
            <Button
              variant="outline"
              onClick={() => {
                setSelectedRequest(null);
                setRejectionReason('');
              }}
            >
              Отмена
            </Button>
            <Button variant="danger" onClick={handleReject} isLoading={isProcessing}>
              Отклонить
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
