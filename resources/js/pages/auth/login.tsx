import { Head, Link, useForm } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import { FormEventHandler } from 'react';

import AsgAuthLayout, { botonAsg, CampoAsg, enlaceAsg, estiloBotonAsg } from '@/layouts/auth/asg-auth-layout';

interface LoginProps {
    status?: string;
    canResetPassword: boolean;
}

export default function Login({ status, canResetPassword }: LoginProps) {
    const { data, setData, post, processing, errors, reset } = useForm({
        email: '',
        password: '',
    });

    const enviar: FormEventHandler = (e) => {
        e.preventDefault();
        post(route('login'), {
            onFinish: () => reset('password'),
        });
    };

    return (
        <AsgAuthLayout title="Bienvenido de nuevo 👋" description="Hoy es un nuevo día. Inicia sesión para empezar a gestionar tus proyectos.">
            <Head title="Iniciar sesión" />

            {status && <p className="mb-4 text-sm font-medium text-green-700">{status}</p>}

            <form onSubmit={enviar} className="flex flex-col gap-4">
                <CampoAsg
                    id="email"
                    etiqueta="Correo electrónico"
                    type="email"
                    required
                    autoFocus
                    tabIndex={1}
                    autoComplete="email"
                    placeholder="ejemplo@correo.com"
                    value={data.email}
                    onChange={(e) => setData('email', e.target.value)}
                    error={errors.email}
                />

                <CampoAsg
                    id="password"
                    etiqueta="Contraseña"
                    type="password"
                    required
                    tabIndex={2}
                    autoComplete="current-password"
                    placeholder="Tu contraseña"
                    value={data.password}
                    onChange={(e) => setData('password', e.target.value)}
                    error={errors.password}
                />

                {canResetPassword && (
                    <Link href={route('password.request')} tabIndex={4} className={`${enlaceAsg} self-end`}>
                        ¿Olvidaste tu contraseña?
                    </Link>
                )}

                <button type="submit" tabIndex={3} disabled={processing} className={botonAsg} style={estiloBotonAsg}>
                    {processing && <LoaderCircle size={16} className="animate-spin" />}
                    Ingresar
                </button>
            </form>
        </AsgAuthLayout>
    );
}