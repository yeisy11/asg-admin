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

interface Product {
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
    products: Paginated<Product>;
    filters: { search: string };
}

type ProductForm = {
    name: string;
    reference: string;
    color: string;
    price: string;
};

const breadcrumbs: BreadcrumbItem[] = [{ title: 'Productos', href: '/productos' }];

const formatCop = (value: number) => new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(value);

export default function ProductosIndex({ products, filters }: Props) {
    const [search, setSearch] = useState(filters.search ?? '');
    const [formOpen, setFormOpen] = useState(false);
    const [editing, setEditing] = useState<Product | null>(null);
    const [deleting, setDeleting] = useState<Product | null>(null);
    const [deletingNow, setDeletingNow] = useState(false);

    const { data, setData, post, put, processing, errors, reset, clearErrors } = useForm<ProductForm>({
        name: '',
        reference: '',
        color: '',
        price: '',
    });

    const runSearch: FormEventHandler = (e) => {
        e.preventDefault();
        const term = search.trim();
        router.get(route('products.index'), term ? { search: term } : {}, { preserveState: true, replace: true });
    };

    const openCreate = () => {
        setEditing(null);
        reset();
        clearErrors();
        setFormOpen(true);
    };

    const openEdit = (product: Product) => {
        setEditing(product);
        clearErrors();
        setData({
            name: product.name,
            reference: product.reference,
            color: product.color,
            price: String(product.price),
        });
        setFormOpen(true);
    };

    const closeForm = () => {
        setFormOpen(false);
        setEditing(null);
        reset();
        clearErrors();
    };

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        const options = { preserveScroll: true, onSuccess: closeForm };

        if (editing) {
            put(route('products.update', editing.id), options);
        } else {
            post(route('products.store'), options);
        }
    };

    const confirmDelete = () => {
        if (!deleting) return;

        setDeletingNow(true);
        router.delete(route('products.destroy', deleting.id), {
            preserveScroll: true,
            onSuccess: () => setDeleting(null),
            onFinish: () => setDeletingNow(false),
        });
    };

    const pricePreview = data.price ? formatCop(Number(data.price)) : null;

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Productos" />

            <div className="flex min-h-full flex-1 flex-col bg-[#f4f5f8] p-5 text-gray-800">
                <div className="mx-auto w-full max-w-6xl">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <Button onClick={openCreate} className="gap-2">
                        <Plus />
                        Agregar producto
                    </Button>

                    <form onSubmit={runSearch} className="flex w-full max-w-xs items-center gap-2">
                        <Input
                            type="search"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Buscar..."
                            aria-label="Buscar productos"
                            className="bg-white text-gray-900 placeholder:text-gray-400"
                        />
                        <Button type="submit" variant="outline" size="icon" aria-label="Buscar" className="border-gray-300 bg-white text-gray-700 hover:bg-neutral-100">
                            <Search />
                        </Button>
                    </form>
                </div>

                <div className="overflow-hidden rounded-sm border border-gray-300 bg-white shadow-sm">
                    <ComercialTabs active="productos" />
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[640px] border-collapse text-sm">
                            <thead>
                                <tr className="bg-[#eeeeee] text-left text-gray-700">
                                    <th className="border border-gray-300 px-3 py-2 font-semibold">ID</th>
                                    <th className="border border-gray-300 px-3 py-2 font-semibold">Nombre del artículo</th>
                                    <th className="border border-gray-300 px-3 py-2 font-semibold">Referencia</th>
                                    <th className="border border-gray-300 px-3 py-2 font-semibold">Color</th>
                                    <th className="border border-gray-300 px-3 py-2 text-right font-semibold">Precio</th>
                                    <th className="border border-gray-300 px-3 py-2 text-center font-semibold">Acciones</th>
                                </tr>
                            </thead>
                            <tbody>
                                {products.data.length === 0 ? (
                                    <tr>
                                        <td colSpan={6} className="border border-gray-300 px-3 py-10 text-gray-500 text-center">
                                            {filters.search ? `Sin resultados para "${filters.search}".` : 'Aún no hay productos registrados.'}
                                        </td>
                                    </tr>
                                ) : (
                                    products.data.map((product) => (
                                        <tr key={product.id} className="hover:bg-neutral-50">
                                            <td className="border border-gray-300 px-3 py-2 font-medium">{product.code}</td>
                                            <td className="border border-gray-300 px-3 py-2">{product.name}</td>
                                            <td className="border border-gray-300 px-3 py-2">{product.reference}</td>
                                            <td className="border border-gray-300 px-3 py-2">{product.color}</td>
                                            <td className="border border-gray-300 px-3 py-2 text-right tabular-nums">{formatCop(product.price)}</td>
                                            <td className="border border-gray-300 px-3 py-2">
                                                <div className="flex items-center justify-center gap-1">
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        className="text-blue-600 hover:text-blue-700"
                                                        onClick={() => openEdit(product)}
                                                        aria-label={`Editar ${product.code}`}
                                                    >
                                                        <Pencil />
                                                    </Button>
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        className="text-red-500 hover:text-red-600"
                                                        onClick={() => setDeleting(product)}
                                                        aria-label={`Eliminar ${product.code}`}
                                                    >
                                                        <Trash2 />
                                                    </Button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>

                    {products.total > 0 && (
                        <div className="flex items-center justify-between border-t border-gray-300 text-gray-500 px-3 py-2 text-xs">
                            <span>
                                Mostrando {products.from}–{products.to} de {products.total}
                            </span>
                            {products.last_page > 1 && (
                                <div className="flex gap-2">
                                    {products.prev_page_url ? (
                                        <Link href={products.prev_page_url} preserveScroll className="rounded-md border border-gray-300 px-3 py-1 hover:bg-neutral-50">
                                            Anterior
                                        </Link>
                                    ) : (
                                        <span className="rounded-md border border-gray-300 px-3 py-1 opacity-40">Anterior</span>
                                    )}
                                    {products.next_page_url ? (
                                        <Link href={products.next_page_url} preserveScroll className="rounded-md border border-gray-300 px-3 py-1 hover:bg-neutral-50">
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

            {/* Crear / editar */}
            <Dialog open={formOpen} onOpenChange={(open) => (open ? setFormOpen(true) : closeForm())}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>{editing ? `Editar producto ${editing.code}` : 'Agregar producto'}</DialogTitle>
                        <DialogDescription>
                            El ID se genera automáticamente. La talla y las unidades se manejan en Inventario.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={submit} className="grid gap-4">
                        <div className="grid gap-2">
                            <Label htmlFor="name">Nombre del artículo</Label>
                            <Input
                                id="name"
                                value={data.name}
                                onChange={(e) => setData('name', e.target.value)}
                                placeholder="Camiseta Hombre"
                                autoFocus
                                required
                            />
                            <InputError message={errors.name} />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="grid gap-2">
                                <Label htmlFor="reference">Referencia</Label>
                                <Input
                                    id="reference"
                                    value={data.reference}
                                    onChange={(e) => setData('reference', e.target.value)}
                                    placeholder="Oversize"
                                    required
                                />
                                <InputError message={errors.reference} />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="color">Color</Label>
                                <Input id="color" value={data.color} onChange={(e) => setData('color', e.target.value)} placeholder="Negro" required />
                                <InputError message={errors.color} />
                            </div>
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="price">Precio (COP)</Label>
                            <Input
                                id="price"
                                inputMode="numeric"
                                value={data.price}
                                onChange={(e) => setData('price', e.target.value.replace(/\D/g, ''))}
                                placeholder="80000"
                                required
                            />
                            {pricePreview && <p className="text-muted-foreground text-xs">{pricePreview}</p>}
                            <InputError message={errors.price} />
                        </div>

                        <DialogFooter className="gap-2">
                            <Button type="button" variant="outline" onClick={closeForm}>
                                Cancelar
                            </Button>
                            <Button type="submit" disabled={processing}>
                                {processing && <LoaderCircle className="animate-spin" />}
                                {editing ? 'Guardar cambios' : 'Registrar'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Confirmar eliminación */}
            <Dialog open={deleting !== null} onOpenChange={(open) => !open && setDeleting(null)}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>¿Eliminar producto?</DialogTitle>
                        <DialogDescription>
                            {deleting && `${deleting.code} · ${deleting.name} ${deleting.reference} ${deleting.color}`}
                            <br />
                            Dejará de aparecer en las listas, pero el historial de ventas e inventario se conserva.
                        </DialogDescription>
                    </DialogHeader>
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
