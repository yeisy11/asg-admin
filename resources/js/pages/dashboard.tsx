import { Button } from '@/components/ui/button';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { Head, router } from '@inertiajs/react';
import { FormEventHandler, useState } from 'react';

const breadcrumbs: BreadcrumbItem[] = [
    {
        title: 'Inicio',
        href: '/dashboard',
    },
];

interface Destacado {
    label: string;
    units: number;
}

interface FilaPendiente {
    order: string;
    date: string;
    customer: string;
    reference: string;
    design: string;
    color: string;
    balance: number | null;
    to_order: number;
}

interface Props {
    filters: { desde: string; hasta: string; todo: boolean };
    cards: { reference: Destacado | null; design: Destacado | null; color: Destacado | null; units: number };
    pending: { rows: FilaPendiente[]; count: number; shown: number };
}

const formatCop = (value: number) => new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(value);

const inputFecha = 'h-9 rounded-md border border-gray-300 bg-white px-2 text-sm text-gray-900';
const th = 'border border-gray-300 px-3 py-2 font-medium';
const td = 'border border-gray-300 px-3 py-2';

export default function Dashboard({ filters, cards, pending }: Props) {
    const [desde, setDesde] = useState(filters.desde);
    const [hasta, setHasta] = useState(filters.hasta);

    const filtrar: FormEventHandler = (e) => {
        e.preventDefault();
        const params: Record<string, string> = {};
        if (desde) params.desde = desde;
        if (hasta) params.hasta = hasta;
        router.get(route('dashboard'), params, { preserveState: true, replace: true });
    };

    const periodo = filters.todo ? 'Todo el historial' : `${filters.desde} a ${filters.hasta}`;

    const tarjetas: { titulo: string; valor: string; detalle?: string }[] = [
        { titulo: 'Referencia', valor: cards.reference?.label ?? '—', detalle: cards.reference ? `${cards.reference.units} uds.` : undefined },
        { titulo: 'Diseño', valor: cards.design?.label ?? '—', detalle: cards.design ? `${cards.design.units} uds.` : undefined },
        { titulo: 'Color', valor: cards.color?.label ?? '—', detalle: cards.color ? `${cards.color.units} uds.` : undefined },
        { titulo: 'Unidades', valor: String(cards.units) },
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Inicio - ArtStarGang" />

            <div className="flex min-h-full flex-1 flex-col gap-5 bg-[#f4f5f8] p-5">
                {/* Título y período */}
                <div className="flex flex-wrap items-end justify-between gap-3">
                    <div>
                        <h1 className="text-xl font-bold text-gray-800">Análisis</h1>
                        <p className="text-sm text-gray-600">
                            Lo más vendido · <strong>{periodo}</strong>
                        </p>
                    </div>

                    <form onSubmit={filtrar} className="flex flex-wrap items-end gap-2">
                        <label className="text-xs text-gray-600">
                            Desde
                            <input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} className={`${inputFecha} mt-1 block`} />
                        </label>
                        <label className="text-xs text-gray-600">
                            Hasta
                            <input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} className={`${inputFecha} mt-1 block`} />
                        </label>
                        <Button type="submit" variant="outline" className="border-gray-300 bg-white text-gray-700 hover:bg-neutral-100">
                            Filtrar
                        </Button>
                        <Button type="button" variant="outline" onClick={() => router.get(route('dashboard'))} className="border-gray-300 bg-white text-gray-700 hover:bg-neutral-100">
                            Mes actual
                        </Button>
                        <Button type="button" variant="outline" onClick={() => router.get(route('dashboard'), { todo: 1 })} className="border-gray-300 bg-white text-gray-700 hover:bg-neutral-100">
                            Ver todo
                        </Button>
                    </form>
                </div>

                {/* Indicadores */}
                <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                    {tarjetas.map((tarjeta) => (
                        <div key={tarjeta.titulo} className="flex flex-col gap-2">
                            <label className="text-sm font-medium text-gray-700">{tarjeta.titulo}</label>

                            <div className="flex h-10 items-center justify-between gap-2 rounded-sm border border-gray-300 bg-white px-3 shadow-sm">
                                <span className="truncate text-sm font-semibold text-gray-900">{tarjeta.valor}</span>
                                {tarjeta.detalle && <span className="shrink-0 text-xs text-gray-500">{tarjeta.detalle}</span>}
                            </div>
                        </div>
                    ))}
                </div>

                {/* Pedidos pendientes */}
                <div className="flex flex-col gap-3">
                    <h2 className="text-sm font-semibold text-gray-800">Pedidos Pendientes</h2>

                    <div className="overflow-x-auto rounded-sm border border-gray-300 bg-white text-gray-900 shadow-sm">
                        <table className="w-full min-w-[900px] border-collapse text-left text-sm">
                            <thead className="bg-[#eeeeee] text-gray-700">
                                <tr>
                                    <th className={th}>Pedido</th>
                                    <th className={th}>Fecha</th>
                                    <th className={th}>Nombre del Cliente</th>
                                    <th className={th}>Referencia</th>
                                    <th className={th}>Diseño</th>
                                    <th className={th}>Color</th>
                                    <th className={`${th} text-right`}>Restante</th>
                                    <th className={`${th} text-center`}>Por pedir</th>
                                </tr>
                            </thead>

                            <tbody>
                                {pending.rows.length === 0 ? (
                                    <tr>
                                        <td colSpan={8} className="border border-gray-300 px-3 py-8 text-center text-gray-500">
                                            No hay pedidos pendientes.
                                        </td>
                                    </tr>
                                ) : (
                                    pending.rows.map((fila, indice) => (
                                        <tr key={indice} className="h-10">
                                            <td className={`${td} font-medium`}>{fila.order}</td>
                                            <td className={td}>{fila.date}</td>
                                            <td className={td}>{fila.customer}</td>
                                            <td className={td}>{fila.reference}</td>
                                            <td className={td}>{fila.design}</td>
                                            <td className={td}>{fila.color}</td>
                                            <td className={`${td} text-right tabular-nums`}>{fila.balance === null ? '' : fila.balance > 0 ? formatCop(fila.balance) : '—'}</td>
                                            <td className={`${td} text-center tabular-nums`}>{fila.to_order > 0 ? fila.to_order : '—'}</td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>

                    {pending.count > pending.shown && (
                        <p className="text-xs text-gray-500">
                            Mostrando los {pending.shown} pedidos más antiguos de {pending.count} pendientes. Ve a Gestión de Pedidos para ver todos.
                        </p>
                    )}
                    <p className="text-xs text-gray-500">
                        Un pedido está pendiente mientras tenga saldo por cobrar, o camisetas por pedir sin entregar al cliente.
                    </p>
                </div>
            </div>
        </AppLayout>
    );
}