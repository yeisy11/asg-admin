import { NavUser } from '@/components/nav-user';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarGroup,
    SidebarGroupLabel,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    SidebarMenuSub,
    SidebarMenuSubButton,
    SidebarMenuSubItem,
} from '@/components/ui/sidebar';
import { Link, usePage } from '@inertiajs/react';
import { Briefcase, ChevronDown, Home, ReceiptText, ShoppingCart, Wallet, type LucideIcon } from 'lucide-react';
import { useState } from 'react';

// Imagen del logo (archivo dentro de la carpeta "public"). Si no existe, se muestra el nombre en texto.
const LOGO_SRC = '/logo-asg.png';

type Enlace = { title: string; href: string };
type Grupo = { title: string; icon: LucideIcon; children: Enlace[] };

const enlacesSueltos: (Enlace & { icon: LucideIcon })[] = [
    { title: 'Inicio', href: '/dashboard', icon: Home },
    { title: 'Recibo de Compras', href: '/recibo-compras', icon: ReceiptText },
];

const grupos: Grupo[] = [
    {
        title: 'Gestión Comercial',
        icon: Briefcase,
        children: [
            { title: 'Productos', href: '/productos' },
            { title: 'Inventario', href: '/inventario' },
        ],
    },
    {
        title: 'Gestión de Pedidos',
        icon: ShoppingCart,
        children: [
            { title: 'Ventas', href: '/ventas' },
            { title: 'Pedidos', href: '/pedidos' },
        ],
    },
    {
        title: 'Gestión Financiera',
        icon: Wallet,
        children: [
            { title: 'Ingresos', href: '/ingresos' },
            { title: 'Egresos', href: '/egresos' },
            { title: 'Pagos', href: '/pagos' },
        ],
    },
];

function Logo() {
    const [fallo, setFallo] = useState(false);

    if (fallo) {
        return <span className="px-2 text-lg font-bold tracking-wide">ArtStarGang</span>;
    }

    return <img src={LOGO_SRC} alt="ArtStarGang" className="h-9 w-auto max-w-full object-contain px-2" onError={() => setFallo(true)} />;
}

export function AppSidebar() {
    const { url } = usePage();

    const activo = (href: string) => url === href || url.startsWith(href + '/') || url.startsWith(href + '?');

    return (
        <Sidebar collapsible="icon" variant="inset">
            <SidebarHeader>
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton size="lg" asChild>
                            <Link href="/dashboard" prefetch>
                                <Logo />
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarHeader>

            <SidebarContent>
                <SidebarGroup className="px-2 py-0">
                    <SidebarGroupLabel>Opciones</SidebarGroupLabel>

                    <SidebarMenu>
                        {enlacesSueltos.map((item) => (
                            <SidebarMenuItem key={item.href}>
                                <SidebarMenuButton asChild isActive={activo(item.href)} tooltip={{ children: item.title }}>
                                    <Link href={item.href} prefetch>
                                        <item.icon />
                                        <span>{item.title}</span>
                                    </Link>
                                </SidebarMenuButton>
                            </SidebarMenuItem>
                        ))}

                        {grupos.map((grupo) => (
                            <Collapsible
                                key={grupo.title}
                                asChild
                                defaultOpen={grupo.children.some((hijo) => activo(hijo.href))}
                                className="group/collapsible"
                            >
                                <SidebarMenuItem>
                                    <CollapsibleTrigger asChild>
                                        <SidebarMenuButton tooltip={{ children: grupo.title }}>
                                            <grupo.icon />
                                            <span>{grupo.title}</span>
                                            <ChevronDown className="ml-auto transition-transform group-data-[state=open]/collapsible:rotate-180" />
                                        </SidebarMenuButton>
                                    </CollapsibleTrigger>

                                    <CollapsibleContent>
                                        <SidebarMenuSub>
                                            {grupo.children.map((hijo) => (
                                                <SidebarMenuSubItem key={hijo.href}>
                                                    <SidebarMenuSubButton asChild isActive={activo(hijo.href)}>
                                                        <Link href={hijo.href}>
                                                            <span>{hijo.title}</span>
                                                        </Link>
                                                    </SidebarMenuSubButton>
                                                </SidebarMenuSubItem>
                                            ))}
                                        </SidebarMenuSub>
                                    </CollapsibleContent>
                                </SidebarMenuItem>
                            </Collapsible>
                        ))}
                    </SidebarMenu>
                </SidebarGroup>
            </SidebarContent>

            <SidebarFooter>
                <NavUser />
            </SidebarFooter>
        </Sidebar>
    );
}