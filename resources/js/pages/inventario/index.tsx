import ComercialTabs from '@/components/comercial-tabs';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { Head, Link, router, useForm } from '@inertiajs/react';
import { LoaderCircle, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { FormEventHandler, useState } from 'react';

type Status = 'disponible' | 'stock_bajo' | 'agotado';

interface Item {
    id: number;
    code: string;
    name: string;
    reference: string;
    color: string;
    price: number;
    size: string;
    initial: number;
    entries: number;
    sold: number;
    available: number;
    status: Status;
}

interface ProductOption {
    id: number;
    code: string;
    name: string;
    reference: string;
    color: string;
    price: number;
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
    items: Paginated<Item>;
    filters: { search: string };
    products: ProductOption[];
    sizes: string[];
}

type AddForm = {
    product_id: string;
    size: string;
    initial_stock: string;
};

type EntryForm = {
    entry: string;
};

const breadcrumbs: BreadcrumbItem[] = [{ title: 'Inventario', href: '/inventario' }];

const formatCop = (value: number) => new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(value);

const statusStyle: Record<Status, { label: string; className: string }> = {
    disponible: { label: 'Disponible', className: 'text-green-600' },
    stock_bajo: { label: 'Stock bajo', className: 'text-orange-500' },
    agotado: { label: 'Agotado', className: 'text-red-600' },
};

const selectClass =
    'border-input bg-background text-foreground focus-visible:ring-ring flex h-10 w-full rounded-md border px-3 py-2 text-sm focus-visible:ring-2 focus-visible:outline-hidden';

export default function InventarioIndex({ items, filters, products, sizes }: Props) {
    const [search, setSearch] = useState(filters.search ?? '');
    const [addOpen, setAddOpen] = useState(false);
    const [entryItem, setEntryItem] = useState<Item | null>(null);
    const [deleting, setDeleting] = useState<Item | null>(null);
    const [deleteError, setDeleteError] = useState<string | null>(null);
    const [deletingNow, setDeletingNow] = useState(false);

    const addForm = useForm<AddForm>({ product_id: '', size: '', initial_stock: '0' });
    const entryForm = useForm<EntryForm>({ entry: '' });

    const runSearch: FormEventHandler = (e) => {
        e.preventDefault();
        const term = search.trim();
        router.get(route('inventory.index'), term ? { search: term } : {}, { preserveState: true, replace: true });
    };

    const openAdd = () => {
        addForm.reset();
        addForm.clearErrors();
        setAddOpen(true);
    };

    const closeAdd = () => {
        setAddOpen(false);
        addForm.reset();
        addForm.clearErrors();
    };

    const submitAdd: FormEventHandler = (e) => {
        e.preventDefault();
        addForm.post(route('inventory.store'), { preserveScroll: true, onSuccess: closeAdd });
    };

    const openEntry = (item: Item) => {
        entryForm.reset();
        entryForm.clearErrors();
        setEntryItem(item);
    };

    const closeEntry = () => {
        setEntryItem(null);
        entryForm.reset();
        entryForm.clearErrors();
    };

    const submitEntry: FormEventHandler = (e) => {
        e.preventDefault();
        if (!entryItem) return;

        entryForm.post(route('inventory.entries.store', entryItem.id), { preserveScroll: true, onSuccess: closeEntry });
    };

    const openDelete = (item: Item) => {
        setDeleteError(null);
        setDeleting(item);
    };

    const confirmDelete = () => {
        if (!deleting) return;

        setDeletingNow(true);
        router.delete(route('inventory.destroy', deleting.id), {
            preserveScroll: true,
            onSuccess: () => setDeleting(null),
            onError: (errors) => setDeleteError(errors.delete ?? 'No se pudo eliminar el artículo.'),
            onFinish: () => setDeletingNow(false),
        });
    };

    const selectedProduct = products.find((p) => String(p.id) === addForm.data.product_id);

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Inventario" />

            <div className="flex min-h-full flex-1 flex-col bg-[#f4f5f8] p-5 text-gray-800">
                <div className="mx-auto w-full max-w-7xl">
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                        <Button onClick={openAdd} className="gap-2">
                            <Plus />
                            Agregar al inventario
                        </Button>

                        <form onSubmit={runSearch} className="flex w-full max-w-xs items-center gap-2">
                            <Input
                                type="search"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Buscar..."
                                aria-label="Buscar en el inventario"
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
                        <ComercialTabs active="inventario" />

                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[980px] border-collapse text-sm">
                                <thead>
                                    <tr className="bg-[#eeeeee] text-left text-gray-700">
                                        <th className="border border-gray-300 px-3 py-2 font-semibold">ID</th>
                                        <th className="border border-gray-300 px-3 py-2 font-semibold">Nombre del artículo</th>
                                        <th className="border border-gray-300 px-3 py-2 font-semibold">Referencia</th>
                                        <th className="border border-gray-300 px-3 py-2 font-semibold">Color</th>
                                        <th className="border border-gray-300 px-3 py-2 text-center font-semibold">Talla</th>
                                        <th className="border border-gray-300 px-3 py-2 text-right font-semibold">Precio</th>
                                        <th className="border border-gray-300 px-3 py-2 text-center font-semibold">Inicial</th>
                                        <th className="border border-gray-300 px-3 py-2 text-center font-semibold">Entrada</th>
                                        <th className="border border-gray-300 px-3 py-2 text-center font-semibold">Vendidos</th>
                                        <th className="border border-gray-300 px-3 py-2 text-center font-semibold">Disponibles</th>
                                        <th className="border border-gray-300 px-3 py-2 text-center font-semibold">Estado</th>
                                        <th className="border border-gray-300 px-3 py-2 text-center font-semibold">Acciones</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {items.data.length === 0 ? (
                                        <tr>
                                            <td colSpan={12} className="border border-gray-300 px-3 py-10 text-center text-gray-500">
                                                {filters.search
                                                    ? `Sin resultados para "${filters.search}".`
                                                    : 'Aún no hay artículos en el inventario. Agrega uno con el botón de arriba.'}
                                            </td>
                                        </tr>
                                    ) : (
                                        items.data.map((item) => {
                                            const status = statusStyle[item.status];

                                            return (
                                                <tr key={item.id} className="hover:bg-neutral-50">
                                                    <td className="border border-gray-300 px-3 py-2 font-medium">{item.code}</td>
                                                    <td className="border border-gray-300 px-3 py-2">{item.name}</td>
                                                    <td className="border border-gray-300 px-3 py-2">{item.reference}</td>
                                                    <td className="border border-gray-300 px-3 py-2">{item.color}</td>
                                                    <td className="border border-gray-300 px-3 py-2 text-center">{item.size}</td>
                                                    <td className="border border-gray-300 px-3 py-2 text-right tabular-nums">{formatCop(item.price)}</td>
                                                    <td className="border border-gray-300 px-3 py-2 text-center tabular-nums">{item.initial}</td>
                                                    <td className="border border-gray-300 px-3 py-2 text-center tabular-nums">{item.entries}</td>
                                                    <td className="border border-gray-300 px-3 py-2 text-center tabular-nums">{item.sold}</td>
                                                    <td className={`border border-gray-300 px-3 py-2 text-center font-semibold tabular-nums ${status.className}`}>
                                                        {item.available}
                                                    </td>
                                                    <td className={`border border-gray-300 px-3 py-2 text-center font-medium ${status.className}`}>
                                                        {status.label}
                                                    </td>
                                                    <td className="border border-gray-300 px-3 py-2">
                                                        <div className="flex items-center justify-center gap-1">
                                                            <Button
                                                                variant="ghost"
                                                                size="icon"
                                                                className="text-blue-600 hover:text-blue-700"
                                                                onClick={() => openEntry(item)}
                                                                aria-label={`Registrar entrada de ${item.code} talla ${item.size}`}
                                                            >
                                                                <Pencil />
                                                            </Button>
                                                            <Button
                                                                variant="ghost"
                                                                size="icon"
                                                                className="text-red-500 hover:text-red-600"
                                                                onClick={() => openDelete(item)}
                                                                aria-label={`Eliminar ${item.code} talla ${item.size}`}
                                                            >
                                                                <Trash2 />
                                                            </Button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>

                        {items.total > 0 && (
                            <div className="flex items-center justify-between border-t border-gray-300 px-3 py-2 text-xs text-gray-500">
                                <span>
                                    Mostrando {items.from}–{items.to} de {items.total}
                                </span>
                                {items.last_page > 1 && (
                                    <div className="flex gap-2">
                                        {items.prev_page_url ? (
                                            <Link href={items.prev_page_url} preserveScroll className="rounded-md border border-gray-300 px-3 py-1 hover:bg-neutral-50">
                                                Anterior
                                            </Link>
                                        ) : (
                                            <span className="rounded-md border border-gray-300 px-3 py-1 opacity-40">Anterior</span>
                                        )}
                                        {items.next_page_url ? (
                                            <Link href={items.next_page_url} preserveScroll className="rounded-md border border-gray-300 px-3 py-1 hover:bg-neutral-50">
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

            {/* Agregar al inventario */}
            <Dialog open={addOpen} onOpenChange={(open) => (open ? setAddOpen(true) : closeAdd())}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Agregar al inventario</DialogTitle>
                        <DialogDescription>Elige un producto y la talla que vas a manejar. Si falta el producto, créalo primero en Productos.</DialogDescription>
                    </DialogHeader>

                    <form onSubmit={submitAdd} className="grid gap-4">
                        <div className="grid gap-2">
                            <Label htmlFor="product_id">Producto</Label>
                            <select
                                id="product_id"
                                className={selectClass}
                                value={addForm.data.product_id}
                                onChange={(e) => addForm.setData('product_id', e.target.value)}
                                required
                            >
                                <option value="">Seleccione...</option>
                                {products.map((p) => (
                                    <option key={p.id} value={p.id}>
                                        {p.code} · {p.name} · {p.reference} · {p.color}
                                    </option>
                                ))}
                            </select>
                            {selectedProduct && <p className="text-muted-foreground text-xs">Precio: {formatCop(selectedProduct.price)}</p>}
                            <InputError message={addForm.errors.product_id} />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="grid gap-2">
                                <Label htmlFor="size">Talla</Label>
                                <select
                                    id="size"
                                    className={selectClass}
                                    value={addForm.data.size}
                                    onChange={(e) => addForm.setData('size', e.target.value)}
                                    required
                                >
                                    <option value="">Seleccione...</option>
                                    {sizes.map((size) => (
                                        <option key={size} value={size}>
                                            {size}
                                        </option>
                                    ))}
                                </select>
                                <InputError message={addForm.errors.size} />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="initial_stock">Stock inicial</Label>
                                <Input
                                    id="initial_stock"
                                    inputMode="numeric"
                                    value={addForm.data.initial_stock}
                                    onChange={(e) => addForm.setData('initial_stock', e.target.value.replace(/\D/g, ''))}
                                    required
                                />
                                <InputError message={addForm.errors.initial_stock} />
                            </div>
                        </div>

                        <DialogFooter className="gap-2">
                            <Button type="button" variant="outline" onClick={closeAdd}>
                                Cancelar
                            </Button>
                            <Button type="submit" disabled={addForm.processing}>
                                {addForm.processing && <LoaderCircle className="animate-spin" />}
                                Registrar
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Edición de artículo: registrar entrada */}
            <Dialog open={entryItem !== null} onOpenChange={(open) => !open && closeEntry()}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Edición de artículo</DialogTitle>
                        <DialogDescription>
                            Los datos del producto se editan en Productos. Aquí registras las unidades que llegan.
                        </DialogDescription>
                    </DialogHeader>

                    {entryItem && (
                        <form onSubmit={submitEntry} className="grid gap-4">
                            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-md border p-3 text-sm">
                                <div>
                                    <dt className="text-muted-foreground text-xs">Nombre del artículo</dt>
                                    <dd className="font-medium">{entryItem.name}</dd>
                                </div>
                                <div>
                                    <dt className="text-muted-foreground text-xs">Referencia</dt>
                                    <dd className="font-medium">{entryItem.reference}</dd>
                                </div>
                                <div>
                                    <dt className="text-muted-foreground text-xs">Color</dt>
                                    <dd className="font-medium">{entryItem.color}</dd>
                                </div>
                                <div>
                                    <dt className="text-muted-foreground text-xs">Talla</dt>
                                    <dd className="font-medium">{entryItem.size}</dd>
                                </div>
                                <div>
                                    <dt className="text-muted-foreground text-xs">Precio</dt>
                                    <dd className="font-medium">{formatCop(entryItem.price)}</dd>
                                </div>
                                <div>
                                    <dt className="text-muted-foreground text-xs">Disponibles ahora</dt>
                                    <dd className="font-medium">{entryItem.available}</dd>
                                </div>
                            </dl>

                            <div className="grid gap-2">
                                <Label htmlFor="entry">Entrada (unidades)</Label>
                                <Input
                                    id="entry"
                                    inputMode="numeric"
                                    value={entryForm.data.entry}
                                    onChange={(e) => entryForm.setData('entry', e.target.value.replace(/\D/g, ''))}
                                    placeholder="0"
                                    autoFocus
                                    required
                                />
                                <InputError message={entryForm.errors.entry} />
                            </div>

                            <DialogFooter className="gap-2">
                                <Button type="button" variant="outline" onClick={closeEntry}>
                                    Atrás
                                </Button>
                                <Button type="submit" disabled={entryForm.processing}>
                                    {entryForm.processing && <LoaderCircle className="animate-spin" />}
                                    Registrar
                                </Button>
                            </DialogFooter>
                        </form>
                    )}
                </DialogContent>
            </Dialog>

            {/* Confirmar eliminación */}
            <Dialog open={deleting !== null} onOpenChange={(open) => !open && setDeleting(null)}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>¿Eliminar del inventario?</DialogTitle>
                        <DialogDescription>
                            {deleting && `${deleting.code} · ${deleting.name} ${deleting.reference} ${deleting.color} · talla ${deleting.size}`}
                            <br />
                            Solo se puede eliminar si nunca se ha vendido.
                        </DialogDescription>
                    </DialogHeader>
                    <InputError message={deleteError ?? undefined} />
                    <DialogFooter className="gap-2">
                        <Button variant="outline" onClick={() => setDeleting(null)}>
                            Cancelar
                        </Button>
                        <Button variant="destructive" onClick={confirmDelete} disabled={deletingNow}>
                            {deletingNow && <LoaderCircle className="animate-spin" />}
                            Eliminar
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
