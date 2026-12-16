import { Head, Link } from '@inertiajs/react';

interface Fila {
    order: string;
    date: string;
    customer: string;
    article: string;
    reference: string;
    color: string;
    size: string;
    design: string;
    quantity: number;
    to_order: number;
}

interface Props {
    rows: Fila[];
    from: string;
    to: string;
    printedAt: string;
}

const th = 'border border-gray-400 bg-gray-100 px-2 py-1.5 text-left font-semibold';
const td = 'border border-gray-400 px-2 py-1.5';

/** Hoja de pedidos para enviar a quien compra las camisetas y a quien organiza el DTF. */
export default function ImprimirPedidos({ rows, from, to, printedAt }: Props) {
    const totalUnidades = rows.reduce((suma, fila) => suma + fila.quantity, 0);
    const totalPorPedir = rows.reduce((suma, fila) => suma + fila.to_order, 0);

    return (
        <div className="min-h-screen bg-white p-6 text-sm text-gray-900">
            <Head title={`Pedidos ${from} a ${to}`} />
            <style>{'@page { size: landscape; margin: 12mm; }'}</style>

            <div className="mb-4 flex items-center justify-between gap-3 print:hidden">
                <Link href="/pedidos" className="text-sm text-blue-600 hover:underline">
                    ← Volver a pedidos
                </Link>
                <button type="button" onClick={() => window.print()} className="rounded bg-black px-5 py-2 text-sm font-medium text-white hover:bg-gray-800">
                    Imprimir
                </button>
            </div>

            <div className="mb-4 flex items-end justify-between">
                <div>
                    <h1 className="text-xl font-bold">ArtStarGang · Pedidos</h1>
                    <p className="text-gray-600">
                        Del {from} al {to}
                    </p>
                </div>
                <p className="text-xs text-gray-500">Impreso: {printedAt}</p>
            </div>

            <table className="w-full border-collapse text-[13px]">
                <thead>
                    <tr>
                        <th className={th}>Pedido</th>
                        <th className={th}>Fecha</th>
                        <th className={th}>Cliente</th>
                        <th className={th}>Artículo</th>
                        <th className={th}>Color</th>
                        <th className={`${th} text-center`}>Talla</th>
                        <th className={th}>Diseño</th>
                        <th className={`${th} text-center`}>Cant.</th>
                        <th className={`${th} text-center`}>Por pedir</th>
                    </tr>
                </thead>
                <tbody>
                    {rows.length === 0 ? (
                        <tr>
                            <td colSpan={9} className={`${td} py-8 text-center text-gray-500`}>
                                No hay pedidos activos en ese rango.
                            </td>
                        </tr>
                    ) : (
                        rows.map((fila, indice) => (
                            <tr key={indice} className="break-inside-avoid">
                                <td className={`${td} font-medium`}>{fila.order}</td>
                                <td className={td}>{fila.date}</td>
                                <td className={td}>{fila.customer}</td>
                                <td className={td}>
                                    {fila.article} {fila.reference}
                                </td>
                                <td className={td}>{fila.color}</td>
                                <td className={`${td} text-center`}>{fila.size}</td>
                                <td className={td}>{fila.design}</td>
                                <td className={`${td} text-center font-semibold`}>{fila.quantity}</td>
                                <td className={`${td} text-center font-semibold`}>{fila.to_order > 0 ? fila.to_order : '—'}</td>
                            </tr>
                        ))
                    )}
                </tbody>
                {rows.length > 0 && (
                    <tfoot>
                        <tr>
                            <td colSpan={7} className={`${td} text-right font-semibold`}>
                                Totales
                            </td>
                            <td className={`${td} text-center font-bold`}>{totalUnidades}</td>
                            <td className={`${td} text-center font-bold`}>{totalPorPedir}</td>
                        </tr>
                    </tfoot>
                )}
            </table>

            <p className="mt-3 text-xs text-gray-500">
                «Cant.» son todas las unidades del pedido (todas llevan estampado). «Por pedir» son las camisetas que no estaban en inventario.
            </p>
        </div>
    );
}