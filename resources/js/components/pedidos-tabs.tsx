import { cn } from '@/lib/utils';
import { Link } from '@inertiajs/react';

const tabs = [
    { key: 'ventas', label: 'Ventas', href: '/ventas' },
    { key: 'pedidos', label: 'Pedidos', href: '/pedidos' },
] as const;

/** Pestañas "Ventas | Pedidos" de Gestión de Pedidos. */
export default function PedidosTabs({ active }: { active: (typeof tabs)[number]['key'] }) {
    return (
        <div className="flex gap-1 border-b border-gray-300 bg-white px-3 pt-3">
            {tabs.map((tab) => (
                <Link
                    key={tab.key}
                    href={tab.href}
                    className={cn(
                        '-mb-px rounded-t-sm border border-b-0 px-4 py-1.5 text-sm',
                        active === tab.key
                            ? 'border-gray-300 bg-white font-semibold text-gray-900'
                            : 'border-transparent text-gray-500 hover:text-gray-800',
                    )}
                    aria-current={active === tab.key ? 'page' : undefined}
                >
                    {tab.label}
                </Link>
            ))}
        </div>
    );
}