import FinanzasTabs from '@/components/finanzas-tabs';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { Head, Link, router, useForm } from '@inertiajs/react';
import { Ban, LoaderCircle, Pencil, Plus, Search } from 'lucide-react';
import { FormEventHandler, useState } from 'react';

type Kind = 'ingresos' | 'egresos' | 'pagos';

interface Registro {
    id: number;
    code: string;
    date: string;
    concept: string;
    category: string | null;
    category_label: string | null;
    amount: number;
    canceled: boolean;
    automatic: boolean;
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

interface Props {
    kind: Kind;
    records: Paginated<Registro>;
    filters: { search: string; desde: string; hasta: string; todo: boolean };
    summary: { incomes: number; expenses: number; payments: number; balance: number };
    categories: { value: string; label: string }[];
}

const breadcrumbs: BreadcrumbItem[] = [{ title: 'Gestión Financiera', href: '/ingresos' }];

const formatCop = (value: number) => new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(value);
const hoy = () => new Date().toLocaleDateString('en-CA');

const textos: Record<Kind, { nuevo: string; singular: string }> = {
    ingresos: { nuevo: 'Nuevo ingreso', singular: 'ingreso' },
    egresos: { nuevo: 'Nuevo egreso', singular: 'egreso' },
    pagos: { nuevo: 'Nuevo pago', singular: 'pago' },
};

const selectClass =
    'border-input bg-background text-foreground focus-visible:ring-ring flex h-10 w-full rounded-md border px-3 py-2 text-sm focus-visible:ring-2 focus-visible:outline-hidden';
const inputFecha = 'h-9 rounded-md border border-gray-300 bg-white px-2 text-sm text-gray-900';
const th = 'border border-gray-300 px-3 py-2 font-semibold';
const td = 'border border-gray-300 px-3 py-2';

type FormData = { date: string; concept: string; category: string; amount: string };

export default function Finanzas({ kind, records, filters, summary, categories }: Props) {
    const [search, setSearch] = useState(filters.search ?? '');
    const [desde, setDesde] = useState(filters.desde);
    const [hasta, setHasta] = useState(filters.hasta);
    const [formAbierto, setFormAbierto] = useState(false);
    const [editando, setEditando] = useState<Registro | null>(null);
    const [anulando, setAnulando] = useState<Registro | null>(null);
    const [anulandoAhora, setAnulandoAhora] = useState(false);
    const [errorAnular, setErrorAnular] = useState<string | null>(null);

    const form = useForm<FormData>({ date: hoy(), concept: '', category: '', amount: '' });

    const tieneCategoria = kind !== 'ingresos';
    const valorPreview = form.data.amount ? formatCop(Number(form.data.amount)) : null;
    const ruta = (accion: 'index' | 'store' | 'update' | 'cancel', id?: number) => route(`finance.${kind}.${accion}`, id);

    const aplicarFiltros: FormEventHandler = (e) => {
        e.preventDefault();
        const params: Record<string, string> = {};
        if (desde) params.desde = desde;
        if (hasta) params.hasta = hasta;
        if (search.trim()) params.search = search.trim();
        router.get(ruta('index'), params, { preserveState: true, replace: true });
    };

    const mesActual = () => router.get(ruta('index'));
    const verTodo = () => router.get(ruta('index'), { todo: 1 });

    const abrirNuevo = () => {
        form.reset();
        form.clearErrors();
        form.setData({ date: hoy(), concept: '', category: '', amount: '' });
        setEditando(null);
        setFormAbierto(true);
    };

    const abrirEditar = (registro: Registro) => {
        form.clearErrors();
        form.setData({
            date: registro.date,
            concept: registro.concept,
            category: registro.category ?? '',
            amount: String(registro.amount),
        });
        setEditando(registro);
        setFormAbierto(true);
    };

    const cerrarForm = () => {
        setFormAbierto(false);
        setEditando(null);
        form.clearErrors();
    };

    const guardar: FormEventHandler = (e) => {
        e.preventDefault();

        if (editando) {
            form.put(ruta('update', editando.id), { preserveScroll: true, onSuccess: cerrarForm });
        } else {
            form.post(ruta('store'), { preserveScroll: true, onSuccess: cerrarForm });
        }
    };

    const confirmarAnular = () => {
        if (!anulando) return;

        setAnulandoAhora(true);
        setErrorAnular(null);
        router.post(
            ruta('cancel', anulando.id),
            {},
            {
                preserveScroll: true,
                onSuccess: () => setAnulando(null),
                onError: (errores) => setErrorAnular(errores.cancel ?? 'No se pudo anular.'),
                onFinish: () => setAnulandoAhora(false),
            },
        );
    };

    const periodo = filters.todo ? 'Todo el historial' : `${filters.desde} a ${filters.hasta}`;
    const columnas = 7;

    const tarjetas = [
        { titulo: 'Ingresos', valor: summary.incomes, color: 'text-green-600' },
        { titulo: 'Egresos', valor: summary.expenses, color: 'text-orange-500' },
        { titulo: 'Pagos', valor: summary.payments, color: 'text-orange-500' },
        { titulo: 'Balance', valor: summary.balance, color: summary.balance >= 0 ? 'text-green-600' : 'text-red-600' },
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Gestión Financiera" />

            <div className="flex min-h-full flex-1 flex-col bg-[#f4f5f8] p-5 text-gray-800">
                <div className="mx-auto w-full max-w-7xl">
                    {/* RESUMEN DEL PERÍODO */}
                    <p className="mb-2 text-sm text-gray-600">
                        Resumen del período: <strong>{periodo}</strong>
                    </p>
                    <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
                        {tarjetas.map((tarjeta) => (
                            <div key={tarjeta.titulo} className="rounded-sm border border-gray-300 bg-white p-3 shadow-sm">
                                <p className="text-sm text-gray-500">{tarjeta.titulo}</p>
                                <p className={`text-lg font-semibold tabular-nums ${tarjeta.color}`}>{formatCop(tarjeta.valor)}</p>
                            </div>
                        ))}
                    </div>

                    {/* FILTROS */}
                    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                        <Button onClick={abrirNuevo} className="gap-2">
                            <Plus />
                            {textos[kind].nuevo}
                        </Button>

                        <form onSubmit={aplicarFiltros} className="flex flex-wrap items-end gap-2">
                            <label className="text-xs text-gray-600">
                                Desde
                                <input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} className={`${inputFecha} mt-1 block`} />
                            </label>
                            <label className="text-xs text-gray-600">
                                Hasta
                                <input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} className={`${inputFecha} mt-1 block`} />
                            </label>
                            <Input
                                type="search"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Buscar..."
                                aria-label="Buscar"
                                className="h-9 w-40 bg-white text-gray-900 placeholder:text-gray-400"
                            />
                            <Button type="submit" variant="outline" size="icon" aria-label="Filtrar" className="border-gray-300 bg-white text-gray-700 hover:bg-neutral-100">
                                <Search />
                            </Button>
                            <Button type="button" variant="outline" onClick={mesActual} className="border-gray-300 bg-white text-gray-700 hover:bg-neutral-100">
                                Mes actual
                            </Button>
                            <Button type="button" variant="outline" onClick={verTodo} className="border-gray-300 bg-white text-gray-700 hover:bg-neutral-100">
                                Ver todo
                            </Button>
                        </form>
                    </div>

                    <div className="overflow-hidden rounded-sm border border-gray-300 bg-white shadow-sm">
                        <FinanzasTabs active={kind} />

                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[820px] border-collapse text-sm">
                                <thead>
                                    <tr className="bg-[#eeeeee] text-left text-gray-700">
                                        <th className={th}>N.°</th>
                                        <th className={th}>Fecha</th>
                                        <th className={th}>Concepto</th>
                                        <th className={th}>{tieneCategoria ? 'Categoría' : 'Origen'}</th>
                                        <th className={`${th} text-right`}>Valor</th>
                                        <th className={`${th} text-center`}>Estado</th>
                                        <th className={`${th} text-center`}>Acciones</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {records.data.length === 0 ? (
                                        <tr>
                                            <td colSpan={columnas} className="border border-gray-300 px-3 py-10 text-center text-gray-500">
                                                {filters.search ? `Sin resultados para "${filters.search}".` : `No hay registros en este período.`}
                                            </td>
                                        </tr>
                                    ) : (
                                        records.data.map((registro) => (
                                            <tr key={registro.id} className={registro.canceled ? 'bg-gray-50 text-gray-400' : 'hover:bg-neutral-50'}>
                                                <td className={`${td} font-medium`}>{registro.code}</td>
                                                <td className={td}>{registro.date}</td>
                                                <td className={td}>{registro.concept}</td>
                                                <td className={td}>{tieneCategoria ? registro.category_label : registro.automatic ? 'Automático (venta)' : 'Manual'}</td>
                                                <td className={`${td} text-right tabular-nums ${registro.canceled ? 'line-through' : ''}`}>{formatCop(registro.amount)}</td>
                                                <td className={`${td} text-center font-medium ${registro.canceled ? 'text-gray-400' : 'text-green-600'}`}>
                                                    {registro.canceled ? 'Anulado' : 'Activo'}
                                                </td>
                                                <td className={td}>
                                                    <div className="flex items-center justify-center gap-1">
                                                        {!registro.canceled && !registro.automatic && (
                                                            <>
                                                                <Button
                                                                    variant="ghost"
                                                                    size="icon"
                                                                    className="text-blue-600 hover:text-blue-700"
                                                                    onClick={() => abrirEditar(registro)}
                                                                    aria-label={`Editar ${registro.code}`}
                                                                >
                                                                    <Pencil />
                                                                </Button>
                                                                <Button
                                                                    variant="ghost"
                                                                    size="icon"
                                                                    className="text-red-500 hover:text-red-600"
                                                                    onClick={() => {
                                                                        setErrorAnular(null);
                                                                        setAnulando(registro);
                                                                    }}
                                                                    aria-label={`Anular ${registro.code}`}
                                                                >
                                                                    <Ban />
                                                                </Button>
                                                            </>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>

                        {records.total > 0 && (
                            <div className="flex items-center justify-between border-t border-gray-300 px-3 py-2 text-xs text-gray-500">
                                <span>
                                    Mostrando {records.from}–{records.to} de {records.total}
                                </span>
                                {records.last_page > 1 && (
                                    <div className="flex gap-2">
                                        {records.prev_page_url ? (
                                            <Link href={records.prev_page_url} preserveScroll className="rounded-md border border-gray-300 px-3 py-1 hover:bg-neutral-50">
                                                Anterior
                                            </Link>
                                        ) : (
                                            <span className="rounded-md border border-gray-300 px-3 py-1 opacity-40">Anterior</span>
                                        )}
                                        {records.next_page_url ? (
                                            <Link href={records.next_page_url} preserveScroll className="rounded-md border border-gray-300 px-3 py-1 hover:bg-neutral-50">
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

            {/* CREAR / EDITAR */}
            <Dialog open={formAbierto} onOpenChange={(abierto) => !abierto && cerrarForm()}>
                <DialogContent>
                    <form onSubmit={guardar} className="space-y-4">
                        <DialogHeader>
                            <DialogTitle>{editando ? `Editar ${textos[kind].singular} ${editando.code}` : textos[kind].nuevo}</DialogTitle>
                            <DialogDescription>Los registros no se borran: si te equivocas, edítalos o anúlalos.</DialogDescription>
                        </DialogHeader>

                        <div className="grid gap-2">
                            <Label htmlFor="fin-fecha">Fecha</Label>
                            <Input id="fin-fecha" type="date" value={form.data.date} onChange={(e) => form.setData('date', e.target.value)} />
                            <InputError message={form.errors.date} />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="fin-concepto">Concepto</Label>
                            <Input
                                id="fin-concepto"
                                value={form.data.concept}
                                onChange={(e) => form.setData('concept', e.target.value)}
                                placeholder="Ej: Compra de camisetas"
                                autoFocus
                            />
                            <InputError message={form.errors.concept} />
                        </div>

                        {tieneCategoria && (
                            <div className="grid gap-2">
                                <Label htmlFor="fin-categoria">Categoría</Label>
                                <select id="fin-categoria" value={form.data.category} onChange={(e) => form.setData('category', e.target.value)} className={selectClass}>
                                    <option value="">Seleccione...</option>
                                    {categories.map((categoria) => (
                                        <option key={categoria.value} value={categoria.value}>
                                            {categoria.label}
                                        </option>
                                    ))}
                                </select>
                                <InputError message={form.errors.category} />
                            </div>
                        )}

                        <div className="grid gap-2">
                            <Label htmlFor="fin-valor">Valor</Label>
                            <Input
                                id="fin-valor"
                                inputMode="numeric"
                                value={form.data.amount}
                                onChange={(e) => form.setData('amount', e.target.value.replace(/\D/g, ''))}
                                placeholder="Ej: 250000"
                            />
                            {valorPreview && <p className="text-muted-foreground text-xs">{valorPreview}</p>}
                            
                            <InputError message={form.errors.amount} />
                        </div>

                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={cerrarForm}>
                                Cancelar
                            </Button>
                            <Button type="submit" disabled={form.processing}>
                                {form.processing && <LoaderCircle className="animate-spin" />}
                                Guardar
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
                            «{anulando?.concept}» por {anulando ? formatCop(anulando.amount) : ''} dejará de sumar en el resumen. El registro no se borra: queda marcado
                            como anulado.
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
        </AppLayout>
    );
}