import { cn } from '@/lib/utils';
import { InputHTMLAttributes, ReactNode } from 'react';

// Imagen del panel derecho (archivo dentro de "public") y su color de fondo.
const IMAGEN_PANEL = '/Images/Logo_ASG.png';
const COLOR_PANEL = '#ececec';

// Color del botón.
const COLOR_BOTON = '#060b0e';

/** Pantallas de acceso: formulario a la izquierda e imagen de la marca a la derecha. */
export default function AsgAuthLayout({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
    return (
        <div className="grid min-h-svh bg-white p-4 text-gray-900 md:grid-cols-2 md:gap-4">
            {/* Imagen: arriba en el celular, a la derecha en pantallas grandes */}
            <div
                className="order-first flex h-36 items-center justify-center overflow-hidden rounded-3xl p-4 md:order-last md:h-auto md:p-12"
                style={{ backgroundColor: COLOR_PANEL }}
            >
                <img src={IMAGEN_PANEL} alt="ArtStarGang" className="h-full w-full object-contain select-none" />
            </div>

            <div className="flex flex-col justify-center px-2 py-8 md:px-12">
                <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center">
                    <h1 className="text-2xl font-bold">{title}</h1>
                    {description && <p className="mt-3 mb-8 text-sm text-gray-600">{description}</p>}
                    {!description && <div className="mb-8" />}

                    {children}
                </div>

                <p className="mt-10 text-center text-[11px] tracking-wide text-gray-400 uppercase">
                    © {new Date().getFullYear()} ArtStarGang · Todos los derechos reservados
                </p>
            </div>
        </div>
    );
}

interface CampoProps extends InputHTMLAttributes<HTMLInputElement> {
    etiqueta: string;
    error?: string;
}


export function CampoAsg({ etiqueta, error, className, id, ...props }: CampoProps) {
    return (
        <div className="grid gap-1.5">
            <label htmlFor={id} className="text-sm font-medium text-gray-900">
                {etiqueta}
            </label>
            <input
                id={id}
                className={cn(
                    'h-11 w-full rounded-lg border border-[#e1e7f1] bg-[#f1f5fb] px-3 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:border-[#12262f] read-only:text-gray-500',
                    className,
                )}
                {...props}
            />
            {error && <p className="text-xs text-red-600">{error}</p>}
        </div>
    );
}

export const botonAsg = 'flex h-11 w-full items-center justify-center gap-2 rounded-lg text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-60';
export const estiloBotonAsg = { backgroundColor: COLOR_BOTON };
export const enlaceAsg = 'text-sm font-medium text-[#1d4ed8] hover:underline';