import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { usersApi, eventRequestsApi } from '../api';
import type { EventRequest } from '../types';
import Card, { CardContent, CardHeader } from '../components/ui/Card';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Badge from '../components/ui/Badge';
import { User, Mail, Calendar, Shield, Edit2, Check, X, FileText } from 'lucide-react';
import { format } from 'date-fns';
import { ru } from 'date-fns/locale';

export default function ProfilePage() {
  const navigate = useNavigate();
  const { user, updateUser, logout } = useAuthStore();
  const [isEditing, setIsEditing] = useState(false);
  const [name, setName] = useState(user?.name || '');
  const [isLoading, setIsLoading] = useState(false);
  const [myRequests, setMyRequests] = useState<EventRequest[]>([]);
  const [loadingRequests, setLoadingRequests] = useState(false);

  useEffect(() => {
    if (user?.role === 'organizer' || user?.role === 'admin') {
      loadMyRequests();
    }
  }, [user]);

  const loadMyRequests = async () => {
    setLoadingRequests(true);
    try {
      const response = await eventRequestsApi.getMy();
      setMyRequests(response.data);
    } catch (error) {
      console.error('Error loading requests:', error);
    } finally {
      setLoadingRequests(false);
    }
  };

  const handleSave = async () => {
    setIsLoading(true);
    try {
      const response = await usersApi.updateMe({ name });
      updateUser(response.data);
      setIsEditing(false);
    } catch (error) {
      console.error('Error updating profile:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const getRoleName = (role: string) => {
    switch (role) {
      case 'admin':
        return 'Администратор';
      case 'organizer':
        return 'Организатор';
      default:
        return 'Пользователь';
    }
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

  if (!user) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center">
        <p className="text-slate-600">Пожалуйста, войдите в аккаунт</p>
        <Button onClick={() => navigate('/login')} className="mt-4">
          Войти
        </Button>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <h1 className="text-2xl font-bold text-slate-900 mb-8">Профиль</h1>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Profile Card */}
        <div className="lg:col-span-1">
          <Card>
            <CardContent className="text-center">
              <div className="w-24 h-24 bg-primary-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <User className="w-12 h-12 text-primary-600" />
              </div>
              
              {isEditing ? (
                <div className="space-y-4">
                  <Input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ваше имя"
                  />
                  <div className="flex gap-2 justify-center">
                    <Button size="sm" onClick={handleSave} isLoading={isLoading}>
                      <Check className="w-4 h-4 mr-1" />
                      Сохранить
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setIsEditing(false);
                        setName(user.name || '');
                      }}
                    >
                      <X className="w-4 h-4 mr-1" />
                      Отмена
                    </Button>
                  </div>
                </div>
              ) : (
                <>
                  <h2 className="text-xl font-semibold text-slate-900 mb-1">
                    {user.name || 'Не указано'}
                  </h2>
                  <button
                    onClick={() => setIsEditing(true)}
                    className="text-sm text-primary-600 hover:text-primary-700 flex items-center justify-center mx-auto"
                  >
                    <Edit2 className="w-4 h-4 mr-1" />
                    Изменить имя
                  </button>
                </>
              )}

              <div className="mt-6 space-y-3 text-left">
                <div className="flex items-center gap-3 text-slate-600">
                  <Mail className="w-5 h-5 text-slate-400" />
                  <span className="text-sm">{user.email}</span>
                </div>
                <div className="flex items-center gap-3 text-slate-600">
                  <Shield className="w-5 h-5 text-slate-400" />
                  <span className="text-sm">{getRoleName(user.role)}</span>
                </div>
                <div className="flex items-center gap-3 text-slate-600">
                  <Calendar className="w-5 h-5 text-slate-400" />
                  <span className="text-sm">
                    Регистрация: {user.created_at
                      ? format(new Date(user.created_at), 'dd.MM.yyyy')
                      : 'Дата не указана'}
                  </span>
                </div>
              </div>

              <Button
                variant="outline"
                className="w-full mt-6"
                onClick={handleLogout}
              >
                Выйти из аккаунта
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Content Area */}
        <div className="lg:col-span-2 space-y-6">
          {/* My Event Requests (for organizers) */}
          {(user.role === 'organizer' || user.role === 'admin') && (
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-slate-900">Мои заявки на мероприятия</h3>
                  <Button size="sm" onClick={() => navigate('/create-request')}>
                    Создать заявку
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {loadingRequests ? (
                  <div className="py-8 text-center">
                    <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-primary-600 mx-auto"></div>
                  </div>
                ) : myRequests.length === 0 ? (
                  <div className="py-8 text-center text-slate-500">
                    <FileText className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                    <p>У вас пока нет заявок</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {myRequests.map((request) => (
                      <div
                        key={request.id}
                        className="p-4 border border-slate-200 rounded-lg"
                      >
                        <div className="flex items-start justify-between mb-2">
                          <h4 className="font-medium text-slate-900">{request.title}</h4>
                          {getStatusBadge(request.status)}
                        </div>
                        <p className="text-sm text-slate-600 mb-2">
                          {format(new Date(request.date), 'd MMMM yyyy, HH:mm', { locale: ru })}
                        </p>
                        {request.status === 'rejected' && request.rejection_reason && (
                          <p className="text-sm text-red-600 bg-red-50 p-2 rounded mt-2">
                            Причина: {request.rejection_reason}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Quick Actions */}
          <Card>
            <CardHeader>
              <h3 className="font-semibold text-slate-900">Быстрые действия</h3>
            </CardHeader>
            <CardContent className="space-y-3">
              <Button
                variant="outline"
                className="w-full justify-start"
                onClick={() => navigate('/tickets')}
              >
                Мои билеты
              </Button>
              <Button
                variant="outline"
                className="w-full justify-start"
                onClick={() => navigate('/')}
              >
                Найти мероприятия
              </Button>
              {user.role === 'admin' && (
                <Button
                  variant="outline"
                  className="w-full justify-start"
                  onClick={() => navigate('/admin')}
                >
                  Админ-панель
                </Button>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
