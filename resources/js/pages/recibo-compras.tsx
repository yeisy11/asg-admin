import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { Head, router } from '@inertiajs/react';
import { LoaderCircle, Plus, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

const breadcrumbs: BreadcrumbItem[] = [
    {
        title: 'Recibo de Compras',
        href: '/recibo-compras',
    },
];

type TipoVenta = '' | 'direct' | 'order';

type TallaOpcion = {
    inventory_item_id: number;
    size: string;
    available: number;
};

type ProductoOpcion = {
    id: number;
    code: string;
    name: string;
    reference: string;
    color: string;
    price: number;
    sizes: TallaOpcion[];
};

type Comprobante = {
    code: string;
    type: 'direct' | 'order';
    total: number;
    change: number;
    balance: number;
    to_order: number;
};

type Props = {
    products: ProductoOpcion[];
    designs: string[];
    methods: string[];
    nextCode: string;
    receipt: Comprobante | null;
};

type Fila = {
    id: number;
    nombre: string;
    referencia: string;
    color: string;
    productId: string;
    inventoryItemId: string;
    cantidad: number;
    precio: number;
    diseno: string;
};

const formatoMoneda = (valor: number) => '$ ' + valor.toLocaleString('es-CO');

const hoy = () => new Date().toLocaleDateString('en-CA'); // AAAA-MM-DD en hora local

const SIN_ABONO = 'sin_abono';

const capitalizar = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1);

const inputBase = 'w-full rounded-sm border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800 outline-none focus:border-gray-500';
const celdaInput = 'w-full border-0 bg-white px-2 py-2 text-sm text-gray-800 outline-none';

export default function ReciboCompras({ products, designs, methods, nextCode, receipt }: Props) {
    const contadorFilas = useRef(0);
    const nuevaFila = (): Fila => ({
        id: ++contadorFilas.current,
        nombre: '',
        referencia: '',
        color: '',
        productId: '',
        inventoryItemId: '',
        cantidad: 0,
        precio: 0,
        diseno: '',
    });

    const [filas, setFilas] = useState<Fila[]>(() => [nuevaFila(), nuevaFila(), nuevaFila()]);
    const [fecha, setFecha] = useState(hoy);
    const [cliente, setCliente] = useState('');
    const [tipoVenta, setTipoVenta] = useState<TipoVenta>('');
    const [metodoPago, setMetodoPago] = useState('');

    const [intentado, setIntentado] = useState(false);
    const [modalPago, setModalPago] = useState(false);
    const [valorRecibido, setValorRecibido] = useState(0);
    const [enviando, setEnviando] = useState(false);
    const [erroresServidor, setErroresServidor] = useState<string[]>([]);
    const [mostrarComprobante, setMostrarComprobante] = useState(false);

    // Muestra la confirmación cuando el servidor devuelve el comprobante.
    useEffect(() => {
        if (receipt) setMostrarComprobante(true);
    }, [receipt?.code]);

    const esPedido = tipoVenta === 'order';
    const sinAbono = esPedido && metodoPago === SIN_ABONO;

    const productoDe = (fila: Fila) => products.find((p) => String(p.id) === fila.productId);
    const tallaDe = (fila: Fila) => productoDe(fila)?.sizes.find((s) => String(s.inventory_item_id) === fila.inventoryItemId);

    const actualizarFila = (id: number, cambios: Partial<Fila>) => {
        setFilas((actuales) => actuales.map((fila) => (fila.id === id ? { ...fila, ...cambios } : fila)));
    };

 
    const unicos = (valores: string[]) => Array.from(new Set(valores));
    const nombres = unicos(products.map((p) => p.name));
    const referenciasDe = (fila: Fila) => unicos(products.filter((p) => p.name === fila.nombre).map((p) => p.reference));
    const coloresDe = (fila: Fila) => unicos(products.filter((p) => p.name === fila.nombre && p.reference === fila.referencia).map((p) => p.color));

    const aplicarSeleccion = (id: number, nombre: string, referencia: string, color: string) => {
        if (nombre && !referencia) {
            const opciones = unicos(products.filter((p) => p.name === nombre).map((p) => p.reference));
            if (opciones.length === 1) referencia = opciones[0];
        }
        if (nombre && referencia && !color) {
            const opciones = unicos(products.filter((p) => p.name === nombre && p.reference === referencia).map((p) => p.color));
            if (opciones.length === 1) color = opciones[0];
        }

        const producto = products.find((p) => p.name === nombre && p.reference === referencia && p.color === color);

        
        actualizarFila(id, {
            nombre,
            referencia,
            color,
            productId: producto ? String(producto.id) : '',
            inventoryItemId: '',
            cantidad: 0,
            precio: producto?.price ?? 0,
        });
    };

    const elegirNombre = (fila: Fila, nombre: string) => aplicarSeleccion(fila.id, nombre, '', '');
    const elegirReferencia = (fila: Fila, referencia: string) => aplicarSeleccion(fila.id, fila.nombre, referencia, '');
    const elegirColor = (fila: Fila, color: string) => aplicarSeleccion(fila.id, fila.nombre, fila.referencia, color);

    const agregarFila = () => setFilas((actuales) => [...actuales, nuevaFila()]);
    const eliminarFila = (id: number) => setFilas((actuales) => actuales.filter((fila) => fila.id !== id));

    
    const filasUsadas = filas.filter((f) => f.nombre || f.referencia || f.color || f.productId || f.inventoryItemId || f.cantidad > 0);

    const total = filasUsadas.reduce((acumulado, fila) => acumulado + fila.cantidad * fila.precio, 0);

    const problemas: string[] = [];
    if (!fecha) problemas.push('Selecciona la fecha.');
    if (!cliente.trim()) problemas.push('Escribe el nombre del cliente.');
    if (!tipoVenta) problemas.push('Selecciona el tipo de venta.');
    if (!metodoPago) problemas.push('Selecciona el método de pago.');
    if (filasUsadas.length === 0) problemas.push('Agrega al menos un artículo.');
    filasUsadas.forEach((fila, indice) => {
        const n = indice + 1;
        const talla = tallaDe(fila);

        if (!fila.nombre) problemas.push(`Artículo ${n}: selecciona el artículo.`);
        else if (!fila.referencia) problemas.push(`Artículo ${n}: selecciona la referencia.`);
        else if (!fila.color) problemas.push(`Artículo ${n}: selecciona el color.`);
        else if (!talla) problemas.push(`Artículo ${n}: selecciona la talla.`);
        else if (fila.cantidad <= 0) problemas.push(`Artículo ${n}: indica la cantidad.`);
        else if (!esPedido && fila.cantidad > talla.available) problemas.push(`Artículo ${n}: solo hay ${talla.available} disponibles en talla ${talla.size}.`);

        if (!fila.diseno.trim()) problemas.push(`Artículo ${n}: indica el diseño.`);
    });

     const avisosPorPedir = esPedido
        ? filasUsadas
              .map((fila, indice) => {
                  const talla = tallaDe(fila);
                  const enInventario = Math.max(talla?.available ?? 0, 0);

                  return {
                      n: indice + 1,
                      nombre: productoDe(fila)?.name ?? '',
                      talla: talla?.size ?? '',
                      enInventario: Math.min(fila.cantidad, enInventario),
                      porPedir: talla ? Math.max(fila.cantidad - enInventario, 0) : 0,
                  };
              })
              .filter((aviso) => aviso.porPedir > 0)
        : [];

    const cambio = Math.max(valorRecibido - total, 0);
    const saldoPendiente = Math.max(total - valorRecibido, 0);
    const puedeFinalizar = esPedido || valorRecibido >= total;

    const abrirPago = () => {
        setIntentado(true);
        if (problemas.length > 0 || total <= 0) return;

        setErroresServidor([]);
        setValorRecibido(0);
        setModalPago(true);
    };

    const reiniciarFormulario = () => {
        contadorFilas.current = 0;
        setFilas([nuevaFila(), nuevaFila(), nuevaFila()]);
        setFecha(hoy());
        setCliente('');
        setTipoVenta('');
        setMetodoPago('');
        setValorRecibido(0);
        setIntentado(false);
        setErroresServidor([]);
    };

    const finalizar = () => {
        if (!puedeFinalizar || enviando) return;

        router.post(
            route('recibo-compras.store'),
            {
                sold_at: fecha,
                customer_name: cliente.trim(),
                type: tipoVenta,
                method: metodoPago,
                received: valorRecibido,
                items: filasUsadas.map((fila) => ({
                    inventory_item_id: Number(fila.inventoryItemId),
                    quantity: fila.cantidad,
                    unit_price: fila.precio,
                    design: fila.diseno.trim(),
                })),
            },
            {
                preserveScroll: true,
                onStart: () => setEnviando(true),
                onSuccess: () => {
                    setModalPago(false);
                    reiniciarFormulario();
                },
                onError: (errores) => setErroresServidor(Object.values(errores)),
                onFinish: () => setEnviando(false),
            },
        );
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Recibo de Compras" />

            <div className="min-h-full flex-1 bg-[#f4f5f9] p-4 text-gray-800 md:p-6">
                <div className="mx-auto max-w-7xl rounded-lg bg-white p-5 shadow-sm md:p-8">
                    {/* ENCABEZADO */}

                    <h1 className="mb-8 text-center text-2xl font-semibold text-gray-800">Recibo de Compras</h1>

                    {/* INFORMACIÓN DEL RECIBO */}

                    <div className="mb-5 grid grid-cols-1 gap-4 md:grid-cols-2">
                        <div>
                            <label className="mb-1 block text-sm font-medium text-gray-700">Fecha:</label>

                            <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} className={inputBase} />
                        </div>

                        <div>
                            <label className="mb-1 block text-sm font-medium text-gray-700">N.º:</label>

                            <input type="text" value={nextCode} readOnly className={`${inputBase} bg-gray-50`} />
                        </div>
                    </div>

                    {/* CLIENTE */}

                    <div className="mb-5">
                        <label className="mb-1 block text-sm font-medium text-gray-700">Nombre del Cliente:</label>

                        <input
                            type="text"
                            placeholder="Ingrese el nombre del cliente"
                            value={cliente}
                            onChange={(e) => setCliente(e.target.value)}
                            className={inputBase}
                        />
                    </div>

                    {/* TIPO DE VENTA Y PAGO */}

                    <div className="mb-7 grid grid-cols-1 gap-4 md:grid-cols-2">
                        <div>
                            <label className="mb-1 block text-sm font-medium text-gray-700">Tipo de Venta:</label>

                            <select value={tipoVenta} onChange={(e) => {
                                        setTipoVenta(e.target.value as TipoVenta);
                                        if (metodoPago === SIN_ABONO) setMetodoPago('');}} className={inputBase}>
                                <option value="">Seleccione...</option>
                                <option value="order">Pedido</option>
                                <option value="direct">Venta</option>
                            </select>
                        </div>

                        <div>
                            <label className="mb-1 block text-sm font-medium text-gray-700">Método de Pago:</label>

                            <select value={metodoPago} onChange={(e) => setMetodoPago(e.target.value)} className={inputBase}>
                                <option value="">Seleccione...</option>
                                {methods.map((metodo) => (
                                    <option key={metodo} value={metodo}>
                                        {capitalizar(metodo)}
                                    </option>
                                ))}
                                {esPedido && <option value={SIN_ABONO}>Sin abono</option>}
                            </select>
                        </div>
                    </div>

                    {/* TABLA DE ARTÍCULOS */}

                    <div className="mb-4">
                        <div className="mb-3 flex items-center justify-between">
                            <h2 className="text-base font-semibold text-gray-800">Artículos</h2>

                            <button
                                type="button"
                                onClick={agregarFila}
                                className="flex items-center gap-2 rounded-md bg-gray-900 px-3 py-2 text-xs font-medium text-white transition hover:bg-gray-700"
                            >
                                <Plus size={15} />
                                Agregar artículo
                            </button>
                        </div>

                        <div className="overflow-x-auto rounded-sm border border-gray-300">
                            <table className={`w-full border-collapse text-sm ${esPedido ? 'min-w-[0px]' : 'min-w-[0px]'}`}>
                                <thead className="bg-[#eeeeee] text-gray-700">
                                    <tr>
                                        <th className="border border-gray-300 px-2 py-3 text-center font-medium">ID</th>
                                        <th className="min-w-[140px] border border-gray-300 px-2 py-3 text-left font-medium">Nombre del Artículo</th>
                                        <th className="min-w-[110px] border border-gray-300 px-2 py-3 text-left font-medium">Referencia</th>
                                        <th className="min-w-[100px] border border-gray-300 px-2 py-3 text-left font-medium">Color</th>
                                        <th className="min-w-[100px] border border-gray-300 px-2 py-3 font-medium">Talla</th>
                                        <th className="min-w-[120px] border border-gray-300 px-2 py-3 font-medium">Diseño</th>
                                        <th className="border border-gray-300 px-2 py-3 font-medium">Cant.</th>
                                        <th className="min-w-[110px] border border-gray-300 px-2 py-3 font-medium">Precio Unit.</th>
                                        <th className="min-w-[110px] border border-gray-300 px-2 py-3 font-medium">Subtotal</th>
                                        <th className="border border-gray-300 px-2 py-3 font-medium">Acción</th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {filas.map((fila, index) => {
                                        const producto = productoDe(fila);
                                        const talla = tallaDe(fila);

                                        return (
                                            <tr key={fila.id}>
                                                <td className="border border-gray-300 px-3 py-2 text-center">{index + 1}</td>

                                               <td className="border border-gray-300 p-1">
                                                    <select
                                                        value={fila.nombre}
                                                        onChange={(e) => elegirNombre(fila, e.target.value)}
                                                        className={celdaInput}
                                                        aria-label={`Nombre del artículo ${index + 1}`}
                                                    >
                                                        <option value="">Seleccione...</option>
                                                        {nombres.map((nombre) => (
                                                            <option key={nombre} value={nombre}>
                                                                {nombre}
                                                            </option>
                                                        ))}
                                                    </select>
                                                </td>

                                                <td className="border border-gray-300 p-1">
                                                    <select
                                                        value={fila.referencia}
                                                        onChange={(e) => elegirReferencia(fila, e.target.value)}
                                                        disabled={!fila.nombre}
                                                        className={`${celdaInput} disabled:bg-gray-50`}
                                                        aria-label={`Referencia del artículo ${index + 1}`}
                                                    >
                                                        <option value="">{fila.nombre ? 'Seleccione...' : '—'}</option>
                                                        {referenciasDe(fila).map((referencia) => (
                                                            <option key={referencia} value={referencia}>
                                                                {referencia}
                                                            </option>
                                                        ))}
                                                    </select>
                                                </td>

                                                <td className="border border-gray-300 p-1">
                                                    <select
                                                        value={fila.color}
                                                        onChange={(e) => elegirColor(fila, e.target.value)}
                                                        disabled={!fila.referencia}
                                                        className={`${celdaInput} disabled:bg-gray-50`}
                                                        aria-label={`Color del artículo ${index + 1}`}
                                                    >
                                                        <option value="">{fila.referencia ? 'Seleccione...' : '—'}</option>
                                                        {coloresDe(fila).map((color) => (
                                                            <option key={color} value={color}>
                                                                {color}
                                                            </option>
                                                        ))} 
                                                    </select>
                                                </td>

                                                <td className="border border-gray-300 p-1">
                                                    <select
                                                        value={fila.inventoryItemId}
                                                        onChange={(e) => actualizarFila(fila.id, { inventoryItemId: e.target.value, cantidad: 0 })}
                                                        disabled={!producto}
                                                        className={`${celdaInput} text-center disabled:bg-gray-50`}
                                                        aria-label={`Talla del artículo ${index + 1}`}
                                                    >
                                                        <option value="">{producto ? 'Talla' : '—'}</option>
                                                        {producto?.sizes.map((s) => (
                                                            <option key={s.inventory_item_id} value={s.inventory_item_id} disabled={!esPedido && s.available <= 0}>
                                                                {s.size} ({s.available > 0 ? `${s.available} disp.` : 'agotado'})
                                                            </option>
                                                        ))}
                                                    </select>
                                                </td>

                                                
                                                    <td className="border border-gray-300 p-1">
                                                        <input
                                                            type="text"
                                                            list="disenos-existentes"
                                                            value={fila.diseno}
                                                            onChange={(e) => actualizarFila(fila.id, { diseno: e.target.value })}
                                                            placeholder="Ej: Tierra Eterna"
                                                            className={celdaInput}
                                                            aria-label={`Diseño del artículo ${index + 1}`}
                                                        />
                                                    </td>
                                                

                                                <td className="border border-gray-300 p-1">
                                                    <input
                                                        type="number"
                                                        min="0"
                                                        max={esPedido ? undefined : talla?.available}
                                                        value={fila.cantidad || ''}
                                                        disabled={!talla}
                                                        onChange={(e) => actualizarFila(fila.id, { cantidad: Math.max(0, Math.floor(Number(e.target.value))) })}
                                                        className={`${celdaInput} text-center disabled:bg-gray-50`}
                                                        aria-label={`Cantidad del artículo ${index + 1}`}
                                                    />
                                                </td>

                                                <td className="border border-gray-300 p-1">
                                                    <input
                                                        type="text"
                                                        inputMode="numeric"
                                                        value={fila.precio ? formatoMoneda(fila.precio) : ''}
                                                        onChange={(e) => actualizarFila(fila.id, { precio: Number(e.target.value.replace(/\D/g, '')) })}
                                                        className={`${celdaInput} text-center`}
                                                        aria-label={`Precio del artículo ${index + 1}`}
                                                    />
                                                </td>

                                                <td className="border border-gray-300 px-3 py-2 text-right font-medium whitespace-nowrap">{formatoMoneda(fila.cantidad * fila.precio)}</td>
                                                <td className="border border-gray-300 px-2 py-2 text-center">
                                                    <button
                                                        type="button"
                                                        onClick={() => eliminarFila(fila.id)}
                                                        title="Eliminar artículo"
                                                        className="text-red-500 hover:text-red-700"
                                                    >
                                                        <Trash2 size={17} />
                                                    </button>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>

                        {products.length === 0 && (
                            <p className="mt-2 text-sm text-amber-700">
                                Aún no hay artículos en el inventario. Agrégalos en Gestión Comercial → Inventario para poder venderlos.
                            </p>
                        )}

                        {avisosPorPedir.length > 0 && (
                            <ul className="mt-3 list-disc rounded-md border border-amber-200 bg-amber-50 py-2 pr-3 pl-7 text-sm text-amber-800">
                                {avisosPorPedir.map((aviso) => (
                                    <li key={aviso.n}>
                                        Artículo {aviso.n} ({aviso.nombre}, talla {aviso.talla}): {aviso.enInventario} del inventario y{' '}
                                        <strong>{aviso.porPedir} por pedir</strong>.
                                    </li>
                                ))}
                            </ul>
                        )}

                        <datalist id="disenos-existentes">
                            {designs.map((diseno) => (
                                <option key={diseno} value={diseno} />
                            ))}
                        </datalist>
                    </div>

                    {/* TOTAL */}

                    <div className="flex justify-end">
                        <div className="flex min-w-60 items-center justify-between border border-gray-300 bg-gray-50 px-4 py-3">
                            <span className="font-medium text-gray-700">Total:</span>

                            <span className="font-semibold text-gray-900">{formatoMoneda(total)}</span>
                        </div>
                    </div>

                    {/* AVISOS */}

                    {intentado && problemas.length > 0 && (
                        <ul className="mx-auto mt-6 max-w-xl list-disc rounded-md border border-red-200 bg-red-50 py-3 pr-4 pl-8 text-sm text-red-700">
                            {problemas.map((problema) => (
                                <li key={problema}>{problema}</li>
                            ))}
                        </ul>
                    )}

                    {/* BOTÓN REGISTRAR */}

                    <div className="mt-8 flex justify-center">
                        <button
                            type="button"
                            onClick={abrirPago}
                            className="min-w-40 rounded-md bg-black px-8 py-2.5 text-sm font-medium text-white hover:bg-gray-800"
                        >
                            Registrar
                        </button>
                    </div>
                </div>
            </div>

            {/* MODAL DE PAGO */}

            {modalPago && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
                    <div className="max-h-full w-full max-w-md overflow-y-auto rounded-lg bg-white p-5 text-gray-800 shadow-2xl">
                        {/* ENCABEZADO */}

                        <div className="mb-5 flex items-center justify-between border-b pb-3">
                            <h2 className="text-lg font-semibold text-gray-800">Compra N.º {nextCode}</h2>

                            <button
                                type="button"
                                onClick={() => setModalPago(false)}
                                aria-label="Cerrar"
                                className="text-xl font-bold text-gray-500 hover:text-black"
                            >
                                ×
                            </button>
                        </div>

                        {erroresServidor.length > 0 && (
                            <ul className="mb-4 list-disc rounded-md border border-red-200 bg-red-50 py-2 pr-3 pl-7 text-sm text-red-700">
                                {erroresServidor.map((error) => (
                                    <li key={error}>{error}</li>
                                ))}
                            </ul>
                        )}

                        {/* TOTAL DE LA COMPRA */}

                        <div className="mb-4">
                            <label className="mb-1 block text-sm font-medium text-gray-700">Total de la compra:</label>

                            <input
                                type="text"
                                readOnly
                                value={formatoMoneda(total)}
                                className="w-full rounded border border-gray-300 bg-gray-100 px-3 py-2 text-sm font-semibold text-gray-800"
                            />
                        </div>

                        {/* VALOR RECIBIDO */}

                            {sinAbono ? (
                                <p className="mb-4 rounded border border-gray-300 bg-gray-50 px-3 py-2 text-sm text-gray-700">
                                    Pedido sin abono: no se recibe dinero ahora y el total queda pendiente.
                                </p>
                            ) : (
                            <div className="mb-4">
                            <label className="mb-2 block text-sm font-medium text-gray-700">{esPedido ? 'Recibido (anticipo):' : 'Recibido:'}</label>

                            <div className="grid grid-cols-2 gap-2">
                                {[100000, 150000, 200000].map((valor) => (
                                    <button
                                        key={valor}
                                        type="button"
                                        onClick={() => setValorRecibido(valor)}
                                        className={`rounded border px-3 py-2 text-sm font-medium transition ${
                                            valorRecibido === valor
                                                ? 'border-black bg-gray-900 text-white'
                                                : 'border-gray-300 bg-gray-100 text-gray-800 hover:bg-gray-200'
                                        }`}
                                    >
                                        {formatoMoneda(valor)}
                                    </button>
                                ))}

                                <button
                                    type="button"
                                    onClick={() => setValorRecibido(total)}
                                    className={`rounded border px-3 py-2 text-sm font-medium transition ${
                                        valorRecibido === total
                                            ? 'border-black bg-gray-900 text-white'
                                            : 'border-gray-300 bg-gray-100 text-gray-800 hover:bg-gray-200'
                                    }`}
                                >
                                    Valor exacto
                                </button>

                                <input
                                    type="number"
                                    min="0"
                                    placeholder="Otro valor"
                                    value={valorRecibido || ''}
                                    onChange={(e) => setValorRecibido(Math.max(0, Math.floor(Number(e.target.value))))}
                                    className="col-span-2 w-full rounded border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800 outline-none focus:border-gray-600"
                                />
                            </div>
                        </div>
                        )}
                        {/* CAMBIO */}

                        <div className="mb-4">
                            <label className="mb-1 block text-sm font-medium text-gray-700">Cambio:</label>
                            <input
                                type="text"
                                readOnly
                                value={formatoMoneda(cambio)}
                                className="w-full rounded border border-gray-300 bg-gray-100 px-3 py-2 text-sm font-semibold text-gray-800"
                            />
                        </div>

                        {/* SALDO PENDIENTE */}

                        <div className="mb-2">
                            <label className="mb-1 block text-sm font-medium text-gray-700">Saldo Pendiente:</label>

                            <input
                                type="text"
                                readOnly
                                value={formatoMoneda(saldoPendiente)}
                                className="w-full rounded border border-gray-300 bg-gray-100 px-3 py-2 text-sm font-semibold text-gray-800"
                            />
                        </div>

                        <p className="mb-6 min-h-5 text-xs text-gray-500">
                            {!puedeFinalizar ? 'Una venta directa debe pagarse completa.' : esPedido && saldoPendiente > 0 ? 'El saldo queda pendiente y se cobra con abonos.' : ''}
                        </p>

                        {/* BOTONES */}

                        <div className="flex justify-end gap-3">
                            <button
                                type="button"
                                onClick={() => setModalPago(false)}
                                className="rounded border border-gray-300 px-5 py-2 text-sm text-gray-700 hover:bg-gray-100"
                            >
                                Atrás
                            </button>

                            <button
                                type="button"
                                onClick={finalizar}
                                disabled={!puedeFinalizar || enviando}
                                className="flex items-center gap-2 rounded bg-black px-5 py-2 text-sm font-medium text-white hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                {enviando && <LoaderCircle size={15} className="animate-spin" />}
                                Finalizar
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* CONFIRMACIÓN */}

            {mostrarComprobante && receipt && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
                    <div className="w-full max-w-md rounded-lg bg-white p-5 text-gray-800 shadow-2xl">
                        <div className="mb-4 flex items-center justify-between border-b pb-3">
                            <h2 className="text-lg font-semibold">{receipt.type === 'order' ? 'Pedido agregado' : 'Compra agregada'}</h2>
                        </div>

                        <p className="text-sm">¡Compra N.º {receipt.code} ha sido registrada exitosamente!</p>

                        <dl className="mt-4 space-y-1 text-sm">
                            <div className="flex justify-between">
                                <dt className="text-gray-500">Total</dt>
                                <dd className="font-semibold">{formatoMoneda(receipt.total)}</dd>
                            </div>
                            {receipt.change > 0 && (
                                <div className="flex justify-between">
                                    <dt className="text-gray-500">Cambio a devolver</dt>
                                    <dd className="font-semibold">{formatoMoneda(receipt.change)}</dd>
                                </div>
                            )}
                            {receipt.to_order > 0 && (
                                <div className="flex justify-between">
                                    <dt className="text-gray-500">Unidades por pedir</dt>
                                    <dd className="font-semibold">{receipt.to_order}</dd>
                                </div>
                            )}
                            {receipt.balance > 0 && (
                                <div className="flex justify-between">
                                    <dt className="text-gray-500">Saldo pendiente</dt>
                                    <dd className="font-semibold">{formatoMoneda(receipt.balance)}</dd>
                                </div>
                            )}
                        </dl>

                        <div className="mt-6 flex justify-end">
                            <button
                                type="button"
                                onClick={() => setMostrarComprobante(false)}
                                className="rounded bg-black px-6 py-2 text-sm font-medium text-white hover:bg-gray-800"
                            >
                                Aceptar
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </AppLayout>
    );
}
