import { Head, Link, useForm } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import { FormEventHandler } from 'react';

import AsgAuthLayout, { botonAsg, CampoAsg, enlaceAsg, estiloBotonAsg } from '@/layouts/auth/asg-auth-layout';

export default function ForgotPassword({ status }: { status?: string }) {
    const { data, setData, post, processing, errors } = useForm({
        email: '',
    });

    const enviar: FormEventHandler = (e) => {
        e.preventDefault();
        post(route('password.email'));
    };

    return (
        <AsgAuthLayout title="Recuperar contraseña" description="Escribe tu correo y te enviaremos un enlace para crear una contraseña nueva.">
            <Head title="Recuperar contraseña" />

            {status && <p className="mb-4 text-sm font-medium text-green-700">{status}</p>}

            <form onSubmit={enviar} className="flex flex-col gap-4">
                <CampoAsg
                    id="email"
                    etiqueta="Correo electrónico"
                    type="email"
                    required
                    autoFocus
                    autoComplete="email"
                    placeholder="ejemplo@correo.com"
                    value={data.email}
                    onChange={(e) => setData('email', e.target.value)}
                    error={errors.email}
                />

                <button type="submit" disabled={processing} className={botonAsg} style={estiloBotonAsg}>
                    {processing && <LoaderCircle size={16} className="animate-spin" />}
                    Enviar enlace
                </button>

                <Link href={route('login')} className={`${enlaceAsg} self-center`}>
                    Volver a iniciar sesión
                </Link>
            </form>
        </AsgAuthLayout>
    );
}