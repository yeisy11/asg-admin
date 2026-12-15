import { cn } from '@/lib/utils';
import { Link } from '@inertiajs/react';

const tabs = [
    { key: 'productos', label: 'Productos', href: '/productos' },
    { key: 'inventario', label: 'Inventario', href: '/inventario' },
] as const;

/** Pestañas "Productos | Inventario" de Gestión Comercial. */
export default function ComercialTabs({ active }: { active: (typeof tabs)[number]['key'] }) {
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
