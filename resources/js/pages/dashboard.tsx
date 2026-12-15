import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { Head } from '@inertiajs/react';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Inicio', href: '/dashboard' },
];

export default function Dashboard() {
    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Inicio - ArtStarGang" />

            <div className="flex min-h-full flex-1 flex-col gap-5 bg-[#f4f5f8] p-5">
                <div>
                    <h1 className="text-xl font-bold text-gray-800">Análisis</h1>
                </div>

                <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                    {['Referencia', 'Diseño', 'Color', 'Unidades'].map((item) => (
                        <div key={item} className="flex flex-col gap-2">
                            <label className="text-sm font-medium text-gray-700">{item}</label>
                            <div className="h-10 rounded-sm border border-gray-300 bg-white shadow-sm"></div>
                        </div>
                    ))}
                </div>

                <div className="flex flex-col gap-3">
                    <h2 className="text-sm font-semibold text-gray-800">Pedidos Pendientes</h2>

                    <div className="overflow-x-auto rounded-sm border border-gray-300 bg-white shadow-sm">
                        <table className="w-full border-collapse text-left text-sm">
                            <thead className="bg-[#eeeeee] text-gray-700">
                                <tr>
                                    <th className="border border-gray-300 px-3 py-2 font-medium">Fecha</th>
                                    <th className="border border-gray-300 px-3 py-2 font-medium">Nombre del Cliente</th>
                                    <th className="border border-gray-300 px-3 py-2 font-medium">Referencia</th>
                                    <th className="border border-gray-300 px-3 py-2 font-medium">Diseño</th>
                                    <th className="border border-gray-300 px-3 py-2 font-medium">Color</th>
                                </tr>
                            </thead>
                            <tbody>
                                {[1, 2, 3].map((fila) => (
                                    <tr key={fila} className="h-10">
                                        <td className="border border-gray-300 px-3"></td>
                                        <td className="border border-gray-300 px-3"></td>
                                        <td className="border border-gray-300 px-3"></td>
                                        <td className="border border-gray-300 px-3"></td>
                                        <td className="border border-gray-300 px-3"></td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}