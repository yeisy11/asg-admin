import { Head, Link } from '@inertiajs/react';

interface Columna {
    key: string;
    label: string;
}

type Fila = Record<string, string | number>;

interface Props {
    sheet: string;
    title: string;
    columns: Columna[];
    totalKey: string;
    rows: Fila[];
    from: string;
    to: string;
    printedAt: string;
}

const th = 'border border-gray-400 bg-gray-100 px-2 py-1.5 text-left font-semibold';
const td = 'border border-gray-400 px-2 py-1.5';

// Columnas que se centran (números y tallas).
const centradas = ['size', 'quantity', 'to_order'];

/** Hoja de pedidos para imprimir: DTF, Camisetas o Producción (cada una con sus columnas). */
export default function ImprimirPedidos({ title, columns, totalKey, rows, from, to, printedAt }: Props) {
    const total = rows.reduce((suma, fila) => suma + Number(fila[totalKey] ?? 0), 0);
    const indiceTotal = columns.findIndex((c) => c.key === totalKey);

    return (
        <div className="min-h-screen bg-white p-6 text-sm text-gray-900">
            <Head title={`${title} · Pedidos ${from} a ${to}`} />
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
                    <h1 className="text-xl font-bold">ArtStarGang · {title}</h1>
                    <p className="text-gray-600">
                        Pedidos del {from} al {to}
                    </p>
                </div>
                <p className="text-xs text-gray-500">Impreso: {printedAt}</p>
            </div>

            <table className="w-full border-collapse text-[13px]">
                <thead>
                    <tr>
                        {columns.map((c) => (
                            <th key={c.key} className={`${th} ${centradas.includes(c.key) ? 'text-center' : ''}`}>
                                {c.label}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {rows.length === 0 ? (
                        <tr>
                            <td colSpan={columns.length} className={`${td} py-8 text-center text-gray-500`}>
                                No hay nada para imprimir en ese rango.
                            </td>
                        </tr>
                    ) : (
                        rows.map((fila, indice) => (
                            <tr key={indice} className="break-inside-avoid">
                                {columns.map((c) => (
                                    <td
                                        key={c.key}
                                        className={`${td} ${centradas.includes(c.key) ? 'text-center' : ''} ${c.key === 'order' ? 'font-medium' : ''} ${
                                            c.key === totalKey ? 'font-semibold' : ''
                                        }`}
                                    >
                                        {fila[c.key]}
                                    </td>
                                ))}
                            </tr>
                        ))
                    )}
                </tbody>
                {rows.length > 0 && indiceTotal >= 0 && (
                    <tfoot>
                        <tr>
                            {indiceTotal > 0 && (
                                <td colSpan={indiceTotal} className={`${td} text-right font-semibold`}>
                                    Total
                                </td>
                            )}
                            <td className={`${td} text-center font-bold`}>{total}</td>
                            {columns.length - indiceTotal - 1 > 0 && <td colSpan={columns.length - indiceTotal - 1} className={td} />}
                        </tr>
                    </tfoot>
                )}
            </table>
        </div>
    );
}