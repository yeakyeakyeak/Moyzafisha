import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ticketsApi } from '../api';
import type { Ticket } from '../types';
import Card, { CardContent } from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import { Calendar, MapPin, Ticket as TicketIcon, QrCode, X } from 'lucide-react';
import { format } from 'date-fns';
import { ru } from 'date-fns/locale';

export default function TicketsPage() {
  const navigate = useNavigate();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);

  useEffect(() => {
    loadTickets();
  }, []);

  const loadTickets = async () => {
    try {
      const response = await ticketsApi.getMy();
      setTickets(response.data);
    } catch (error) {
      console.error('Error loading tickets:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancelTicket = async (ticketId: number) => {
    if (!confirm('Вы уверены, что хотите отменить билет?')) return;

    setIsCancelling(true);
    try {
      await ticketsApi.cancel(ticketId);
      loadTickets();
      setSelectedTicket(null);
    } catch (error) {
      console.error('Error cancelling ticket:', error);
    } finally {
      setIsCancelling(false);
    }
  };

  const getStatusBadge = (status: Ticket['status']) => {
    switch (status) {
      case 'active':
        return <Badge variant="success">Активный</Badge>;
      case 'used':
        return <Badge variant="default">Использован</Badge>;
      case 'cancelled':
        return <Badge variant="danger">Отменён</Badge>;
    }
  };

  const formatDate = (dateString: string | undefined) => {
    if (!dateString) return '';
    return format(new Date(dateString), 'd MMMM yyyy, HH:mm', { locale: ru });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  const activeTickets = tickets.filter((t) => t.status === 'active');
  const pastTickets = tickets.filter((t) => t.status !== 'active');

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <h1 className="text-2xl font-bold text-slate-900 mb-8">Мои билеты</h1>

      {tickets.length === 0 ? (
        <div className="text-center py-16">
          <TicketIcon className="w-16 h-16 text-slate-300 mx-auto mb-4" />
          <h3 className="text-xl font-semibold text-slate-900 mb-2">
            У вас пока нет билетов
          </h3>
          <p className="text-slate-500 mb-6">
            Купите билет на интересное мероприятие
          </p>
          <Button onClick={() => navigate('/')}>Найти мероприятие</Button>
        </div>
      ) : (
        <div className="space-y-8">
          {/* Active Tickets */}
          {activeTickets.length > 0 && (
            <div>
              <h2 className="text-lg font-semibold text-slate-900 mb-4">
                Активные билеты ({activeTickets.length})
              </h2>
              <div className="space-y-4">
                {activeTickets.map((ticket) => (
                  <Card key={ticket.id} hoverable onClick={() => setSelectedTicket(ticket)}>
                    <CardContent className="flex items-center gap-4">
                      <div className="w-20 h-20 bg-primary-100 rounded-lg flex items-center justify-center flex-shrink-0">
                        <QrCode className="w-10 h-10 text-primary-600" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          {getStatusBadge(ticket.status)}
                        </div>
                        <h3 className="font-semibold text-slate-900 truncate">
                          {ticket.event_title}
                        </h3>
                        <div className="flex items-center gap-4 text-sm text-slate-500 mt-2">
                          <span className="flex items-center gap-1">
                            <Calendar className="w-4 h-4" />
                            {formatDate(ticket.event_date)}
                          </span>
                        </div>
                      </div>
                      <Button variant="outline" size="sm">
                        Показать QR
                      </Button>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {/* Past Tickets */}
          {pastTickets.length > 0 && (
            <div>
              <h2 className="text-lg font-semibold text-slate-900 mb-4">
                История ({pastTickets.length})
              </h2>
              <div className="space-y-4">
                {pastTickets.map((ticket) => (
                  <Card key={ticket.id} className="opacity-75">
                    <CardContent className="flex items-center gap-4">
                      <div className="w-20 h-20 bg-slate-100 rounded-lg flex items-center justify-center flex-shrink-0">
                        <TicketIcon className="w-10 h-10 text-slate-400" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          {getStatusBadge(ticket.status)}
                        </div>
                        <h3 className="font-semibold text-slate-900 truncate">
                          {ticket.event_title}
                        </h3>
                        <div className="text-sm text-slate-500 mt-2">
                          {formatDate(ticket.event_date)}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Ticket Detail Modal */}
      <Modal
        isOpen={!!selectedTicket}
        onClose={() => setSelectedTicket(null)}
        title="Ваш билет"
        size="lg"
      >
        {selectedTicket && (
          <div className="space-y-6">
            {/* QR Code */}
            <div className="flex justify-center">
              <div className="bg-white p-4 rounded-xl border border-slate-200">
                <img
                  src={selectedTicket.qr_code}
                  alt="QR код билета"
                  className="w-48 h-48"
                />
              </div>
            </div>

            {/* Event Info */}
            <div className="text-center">
              <h3 className="text-xl font-semibold text-slate-900 mb-2">
                {selectedTicket.event_title}
              </h3>
              <div className="space-y-2 text-slate-600">
                <div className="flex items-center justify-center gap-2">
                  <Calendar className="w-5 h-5 text-primary-600" />
                  <span>{formatDate(selectedTicket.event_date)}</span>
                </div>
                {selectedTicket.event_address && (
                  <div className="flex items-center justify-center gap-2">
                    <MapPin className="w-5 h-5 text-primary-600" />
                    <span>{selectedTicket.event_address}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Actions */}
            <div className="flex gap-3 justify-center">
              <Button variant="outline" onClick={() => setSelectedTicket(null)}>
                Закрыть
              </Button>
              {selectedTicket.status === 'active' && (
                <Button
                  variant="danger"
                  onClick={() => handleCancelTicket(selectedTicket.id)}
                  isLoading={isCancelling}
                >
                  <X className="w-4 h-4 mr-2" />
                  Отменить билет
                </Button>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
