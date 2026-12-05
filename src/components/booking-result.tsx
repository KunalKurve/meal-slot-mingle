import type { Booking } from '@/lib/mess';
import { dateLabel,mealName,time } from '@/lib/mess';
import { CheckCircle2, Copy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
export function BookingResult({booking}:{booking:Booking}){return <section className="rounded-lg border border-border bg-card p-6"><div className="flex items-center gap-3 text-primary"><CheckCircle2/><h2 className="font-display text-2xl">{booking.status==='cancelled'?'Booking cancelled':'Your booking'}</h2></div><p className="mt-5 text-muted-foreground">Booking code</p><div className="flex items-center gap-3"><strong className="break-all font-mono text-2xl">{booking.code}</strong><Button title="Copy booking code" variant="ghost" size="icon" onClick={()=>navigator.clipboard.writeText(booking.code).then(()=>toast.success('Code copied'))}><Copy/></Button></div><p className="mt-5">{mealName(booking.meal_type)} · {dateLabel(booking.date)} · {time(booking.arrival_time)}</p><p className="mt-2">{booking.party_size} {booking.party_size===1?'seat':'seats'} · <span className="capitalize">{booking.status.replace('_',' ')}</span></p></section>}
