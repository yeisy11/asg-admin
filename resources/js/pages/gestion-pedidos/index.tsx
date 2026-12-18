import InputError from '@/components/input-error';
import PedidosTabs from '@/components/pedidos-tabs';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { Head, Link, router, useForm } from '@inertiajs/react';
import { Ban, HandCoins, LoaderCircle, PackageCheck, Printer, Search } from 'lucide-react';
import { FormEventHandler, useEffect, useState } from 'react';

type Estado = 'pagado' | 'pendiente' | 'anulada';

interface Venta {
    id: number;
    code: string;
    date: string;
    customer: string;
    type: 'direct' | 'order';
    total: number;
    paid: number;
    balance: number;
    to_order: number;
    delivered: boolean;
    status: Estado;
}

interface Paginated<T> {
    data: T[];
    total: number;
    from: number | null;
    to: number | null;
    last_page: number;
    prev_page_url: string | null;
    next_page_url: string | null;
}

interface AvisoAbono {
    code: string;
    applied: number;
    change: number;
    balance: number;
}

interface Props {
    tab: 'ventas' | 'pedidos';
    sales: Paginated<Venta>;
    filters: { search: string };
    orderCodes: string[];
    methods: string[];
    payment: AvisoAbono | null;
}

const breadcrumbs: BreadcrumbItem[] = [{ title: 'Gestión de Pedidos', href: '/ventas' }];

const formatCop = (value: number) => new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(value);
const capitalizar = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1);

const estadoStyle: Record<Estado, { label: string; className: string }> = {
    pagado: { label: 'Pagado', className: 'text-green-600' },
    pendiente: { label: 'Pendiente', className: 'text-orange-500' },
    anulada: { label: 'Anulada', className: 'text-gray-400 line-through' },
};

const selectClass =
    'border-input bg-background text-foreground focus-visible:ring-ring flex h-10 w-full rounded-md border px-3 py-2 text-sm focus-visible:ring-2 focus-visible:outline-hidden';

const th = 'border border-gray-300 px-3 py-2 font-semibold';
const td = 'border border-gray-300 px-3 py-2';

export default function GestionPedidos({ tab, sales, filters, orderCodes, methods, payment }: Props) {
    const [search, setSearch] = useState(filters.search ?? '');
    const [abonando, setAbonando] = useState<Venta | null>(null);
    const [anulando, setAnulando] = useState<Venta | null>(null);
    const [anulandoAhora, setAnulandoAhora] = useState(false);
    const [errorAnular, setErrorAnular] = useState<string | null>(null);
    const [imprimirAbierto, setImprimirAbierto] = useState(false);
    const [desde, setDesde] = useState('');
    const [hasta, setHasta] = useState('');
    const [hoja, setHoja] = useState('dtf');
    const [aviso, setAviso] = useState<AvisoAbono | null>(null);

    const abonoForm = useForm({ amount: '', method: '' });

    // Muestra el aviso cuando el servidor confirma un abono.
    useEffect(() => {
        if (payment) setAviso(payment);
    }, [payment?.code, payment?.applied, payment?.balance]);

    const ruta = tab === 'ventas' ? 'sales.index' : 'orders.index';

    const buscar: FormEventHandler = (e) => {
        e.preventDefault();
        const term = search.trim();
        router.get(route(ruta), term ? { search: term } : {}, { preserveState: true, replace: true });
    };

    const abrirAbono = (venta: Venta) => {
        abonoForm.reset();
        abonoForm.clearErrors();
        setAbonando(venta);
    };

    const cerrarAbono = () => {
        setAbonando(null);
        abonoForm.reset();
        abonoForm.clearErrors();
    };

    const enviarAbono: FormEventHandler = (e) => {
        e.preventDefault();
        if (!abonando) return;

        abonoForm.post(route('orders.payments.store', abonando.id), { preserveScroll: true, onSuccess: cerrarAbono });
    };

    const valorAbono = Number(abonoForm.data.amount) || 0;
    const cambioAbono = abonando ? Math.max(valorAbono - abonando.balance, 0) : 0;

    const confirmarAnular = () => {
        if (!anulando) return;

        setAnulandoAhora(true);
        setErrorAnular(null);
        router.post(
            route('sales.cancel', anulando.id),
            {},
            {
                preserveScroll: true,
                onSuccess: () => setAnulando(null),
                onError: (errores) => setErrorAnular(errores.cancel ?? 'No se pudo anular.'),
                onFinish: () => setAnulandoAhora(false),
            },
        );
    };

    const imprimir = () => {
        if (!desde || !hasta) return;

        window.open(route('orders.print', { desde, hasta, hoja }), '_blank');
    };

    const esPedidos = tab === 'pedidos';
    const columnas = esPedidos ? 10 : 8;

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Gestión de Pedidos" />

            <div className="flex min-h-full flex-1 flex-col bg-[#f4f5f8] p-5 text-gray-800">
                <div className="mx-auto w-full max-w-7xl">
                    {aviso && (
                        <div className="mb-4 flex items-start justify-between gap-3 rounded-md border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
                            <p>
                                Abono de {formatCop(aviso.applied)} registrado en {aviso.code}.{' '}
                                {aviso.change > 0 && (
                                    <>
                                        Devuelve <strong>{formatCop(aviso.change)}</strong> de cambio.{' '}
                                    </>
                                )}
                                {aviso.balance > 0 ? `Saldo restante: ${formatCop(aviso.balance)}.` : 'El pedido quedó pagado.'}
                            </p>
                            <button type="button" onClick={() => setAviso(null)} className="font-bold" aria-label="Cerrar aviso">
                                ×
                            </button>
                        </div>
                    )}

                    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                        {esPedidos ? (
                            <Button variant="outline" onClick={() => setImprimirAbierto(true)} className="gap-2 border-gray-300 bg-white text-gray-800">
                                <Printer />
                                Imprimir pedidos
                            </Button>
                        ) : (
                            <span />
                        )}

                        <form onSubmit={buscar} className="flex w-full max-w-xs items-center gap-2">
                            <Input
                                type="search"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Buscar por número o cliente..."
                                aria-label="Buscar"
                                className="bg-white text-gray-900 placeholder:text-gray-400"
                            />
                            <Button
                                type="submit"
                                variant="outline"
                                size="icon"
                                aria-label="Buscar"
                                className="border-gray-300 bg-white text-gray-700 hover:bg-neutral-100"
                            >
                                <Search />
                            </Button>
                        </form>
                    </div>

                    <div className="overflow-hidden rounded-sm border border-gray-300 bg-white shadow-sm">
                        <PedidosTabs active={tab} />

                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[900px] border-collapse text-sm">
                                <thead>
                                    <tr className="bg-[#eeeeee] text-left text-gray-700">
                                        <th className={th}>N.°</th>
                                        <th className={th}>Fecha</th>
                                        <th className={th}>Cliente</th>
                                        {!esPedidos && <th className={`${th} text-center`}>Tipo</th>}
                                        <th className={`${th} text-right`}>Total</th>
                                        {esPedidos && <th className={`${th} text-right`}>Abonado</th>}
                                        {esPedidos && <th className={`${th} text-right`}>Restante</th>}
                                        {esPedidos && <th className={`${th} text-center`}>Por pedir</th>}
                                        <th className={`${th} text-center`}>Estado</th>
                                        <th className={`${th} text-center`}>Acciones</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {sales.data.length === 0 ? (
                                        <tr>
                                            <td colSpan={columnas} className="border border-gray-300 px-3 py-10 text-center text-gray-500">
                                                {filters.search
                                                    ? `Sin resultados para "${filters.search}".`
                                                    : esPedidos
                                                      ? 'Aún no hay pedidos registrados.'
                                                      : 'Aún no hay ventas registradas.'}
                                            </td>
                                        </tr>
                                    ) : (
                                        sales.data.map((venta) => {
                                            const estado = estadoStyle[venta.status];
                                            const anulada = venta.status === 'anulada';

                                            return (
                                                <tr key={venta.id} className={anulada ? 'bg-gray-50 text-gray-400' : 'hover:bg-neutral-50'}>
                                                    <td className={`${td} font-medium`}>{venta.code}</td>
                                                    <td className={td}>{venta.date}</td>
                                                    <td className={td}>{venta.customer}</td>
                                                    {!esPedidos && <td className={`${td} text-center`}>{venta.type === 'order' ? 'Pedido' : 'Venta'}</td>}
                                                    <td className={`${td} text-right tabular-nums`}>{formatCop(venta.total)}</td>
                                                    {esPedidos && <td className={`${td} text-right tabular-nums`}>{formatCop(venta.paid)}</td>}
                                                    {esPedidos && (
                                                        <td className={`${td} text-right font-semibold tabular-nums`}>
                                                            {anulada ? '—' : formatCop(venta.balance)}
                                                        </td>
                                                    )}
                                                    {esPedidos && <td className={`${td} text-center tabular-nums`}>{venta.to_order > 0 ? venta.to_order : '—'}</td>}
                                                    <td className={`${td} text-center font-medium ${estado.className}`}>
                                                        {estado.label}
                                                        {venta.type === 'order' && venta.delivered && !anulada && (
                                                            <span className="block text-xs font-normal text-gray-500">Entregado</span>
                                                        )}
                                                    </td>
                                                    <td className={td}>
                                                        <div className="flex items-center justify-center gap-1">
                                                            {venta.type === 'order' && !anulada && venta.balance > 0 && (
                                                                <Button
                                                                    variant="ghost"
                                                                    size="sm"
                                                                    className="gap-1 text-blue-600 hover:text-blue-700"
                                                                    onClick={() => abrirAbono(venta)}
                                                                >
                                                                    <HandCoins />
                                                                    Abonar
                                                                </Button>
                                                            )}
                                                            
                                                            {venta.type === 'order' && !anulada && !venta.delivered && (
                                                                <Button
                                                                    variant="ghost"
                                                                    size="sm"
                                                                    className="gap-1 text-green-700 hover:text-green-800"
                                                                    onClick={() => router.post(route('orders.deliver', venta.id), {}, { preserveScroll: true })}
                                                                >
                                                                    <PackageCheck />
                                                                    Entregar
                                                                </Button>
                                                            )}
                                                            
                                                            {!anulada && (
                                                                <Button
                                                                    variant="ghost"
                                                                    size="icon"
                                                                    className="text-red-500 hover:text-red-600"
                                                                    onClick={() => {
                                                                        setErrorAnular(null);
                                                                        setAnulando(venta);
                                                                    }}
                                                                    aria-label={`Anular ${venta.code}`}
                                                                >
                                                                    <Ban />
                                                                </Button>
                                                            )}
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>

                        {sales.total > 0 && (
                            <div className="flex items-center justify-between border-t border-gray-300 px-3 py-2 text-xs text-gray-500">
                                <span>
                                    Mostrando {sales.from}–{sales.to} de {sales.total}
                                </span>
                                {sales.last_page > 1 && (
                                    <div className="flex gap-2">
                                        {sales.prev_page_url ? (
                                            <Link href={sales.prev_page_url} preserveScroll className="rounded-md border border-gray-300 px-3 py-1 hover:bg-neutral-50">
                                                Anterior
                                            </Link>
                                        ) : (
                                            <span className="rounded-md border border-gray-300 px-3 py-1 opacity-40">Anterior</span>
                                        )}
                                        {sales.next_page_url ? (
                                            <Link href={sales.next_page_url} preserveScroll className="rounded-md border border-gray-300 px-3 py-1 hover:bg-neutral-50">
                                                Siguiente
                                            </Link>
                                        ) : (
                                            <span className="rounded-md border border-gray-300 px-3 py-1 opacity-40">Siguiente</span>
                                        )}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* REGISTRAR ABONO */}
            <Dialog open={abonando !== null} onOpenChange={(abierto) => !abierto && cerrarAbono()}>
                <DialogContent>
                    <form onSubmit={enviarAbono} className="space-y-4">
                        <DialogHeader>
                            <DialogTitle>Registrar abono</DialogTitle>
                            <DialogDescription>
                                {abonando?.code} · {abonando?.customer}
                            </DialogDescription>
                        </DialogHeader>

                        {abonando && (
                            <dl className="bg-muted grid grid-cols-3 gap-2 rounded-md p-3 text-sm">
                                <div>
                                    <dt className="text-muted-foreground">Total</dt>
                                    <dd className="font-semibold">{formatCop(abonando.total)}</dd>
                                </div>
                                <div>
                                    <dt className="text-muted-foreground">Abonado</dt>
                                    <dd className="font-semibold">{formatCop(abonando.paid)}</dd>
                                </div>
                                <div>
                                    <dt className="text-muted-foreground">Restante</dt>
                                    <dd className="font-semibold">{formatCop(abonando.balance)}</dd>
                                </div>
                            </dl>
                        )}

                        <div className="grid gap-2">
                            <Label htmlFor="abono-valor">Valor recibido</Label>
                            <div className="flex gap-2">
                                <Input
                                    id="abono-valor"
                                    inputMode="numeric"
                                    value={abonoForm.data.amount}
                                    onChange={(e) => abonoForm.setData('amount', e.target.value.replace(/\D/g, ''))}
                                    placeholder="Ej: 50000"
                                    autoFocus
                                />
                                <Button type="button" variant="outline" onClick={() => abonando && abonoForm.setData('amount', String(abonando.balance))}>
                                    Saldo total
                                </Button>
                            </div>
                            {valorAbono > 0 && <p className="text-muted-foreground text-xs">{formatCop(valorAbono)}</p>}
                            <InputError message={abonoForm.errors.amount} />
                            {cambioAbono > 0 && (
                                <p className="text-muted-foreground">
                                    Cambio a devolver: <strong>{formatCop(cambioAbono)}</strong>
                                </p>
                            )}
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="abono-metodo">Método de pago</Label>
                            <select
                                id="abono-metodo"
                                value={abonoForm.data.method}
                                onChange={(e) => abonoForm.setData('method', e.target.value)}
                                className={selectClass}
                            >
                                <option value="">Seleccione...</option>
                                {methods.map((metodo) => (
                                    <option key={metodo} value={metodo}>
                                        {capitalizar(metodo)}
                                    </option>
                                ))}
                            </select>
                            <InputError message={abonoForm.errors.method} />
                        </div>

                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={cerrarAbono}>
                                Cancelar
                            </Button>
                            <Button type="submit" disabled={abonoForm.processing}>
                                {abonoForm.processing && <LoaderCircle className="animate-spin" />}
                                Registrar
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* ANULAR */}
            <Dialog open={anulando !== null} onOpenChange={(abierto) => !abierto && setAnulando(null)}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Anular {anulando?.code}</DialogTitle>
                        <DialogDescription>
                            Se devuelve al inventario lo que se había descontado y se anulan sus pagos e ingresos. El registro no se borra: queda
                            marcado como anulado.
                        </DialogDescription>
                    </DialogHeader>

                    {errorAnular && <p className="text-sm text-red-600">{errorAnular}</p>}

                    <DialogFooter>
                        <Button variant="outline" onClick={() => setAnulando(null)}>
                            Cancelar
                        </Button>
                        <Button variant="destructive" onClick={confirmarAnular} disabled={anulandoAhora}>
                            {anulandoAhora && <LoaderCircle className="animate-spin" />}
                            Anular
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* IMPRIMIR PEDIDOS */}
            <Dialog open={imprimirAbierto} onOpenChange={setImprimirAbierto}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Imprimir pedidos</DialogTitle>
                        <DialogDescription>Elige la hoja y el rango de pedidos. Se abre en otra pestaña lista para imprimir.</DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-2">
                        <Label htmlFor="imp-hoja">Hoja</Label>
                        <select id="imp-hoja" value={hoja} onChange={(e) => setHoja(e.target.value)} className={selectClass}>
                            <option value="dtf">DTF (pedido, diseño y cantidad)</option>
                            <option value="camisetas">Camisetas (lo que hay que pedir)</option>
                            <option value="produccion">Producción (completa)</option>
                        </select>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <div className="grid gap-2">
                            <Label htmlFor="imp-desde">Desde</Label>
                            <select id="imp-desde" value={desde} onChange={(e) => setDesde(e.target.value)} className={selectClass}>
                                <option value="">Seleccione...</option>
                                {orderCodes.map((codigo) => (
                                    <option key={codigo} value={codigo}>
                                        {codigo}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="imp-hasta">Hasta</Label>
                            <select id="imp-hasta" value={hasta} onChange={(e) => setHasta(e.target.value)} className={selectClass}>
                                <option value="">Seleccione...</option>
                                {orderCodes.map((codigo) => (
                                    <option key={codigo} value={codigo}>
                                        {codigo}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    {orderCodes.length === 0 && <p className="text-sm text-gray-500">Aún no hay pedidos para imprimir.</p>}

                    <DialogFooter>
                        <Button variant="outline" onClick={() => setImprimirAbierto(false)}>
                            Cancelar
                        </Button>
                        <Button onClick={imprimir} disabled={!desde || !hasta} className="gap-2">
                            <Printer />
                            Abrir hoja
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}