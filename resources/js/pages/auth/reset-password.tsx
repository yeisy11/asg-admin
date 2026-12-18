import { Head, useForm } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import { FormEventHandler } from 'react';

import AsgAuthLayout, { botonAsg, CampoAsg, estiloBotonAsg } from '@/layouts/auth/asg-auth-layout';

interface ResetPasswordProps {
    token: string;
    email: string;
}

export default function ResetPassword({ token, email }: ResetPasswordProps) {
    const { data, setData, post, processing, errors, reset } = useForm({
        token,
        email,
        password: '',
        password_confirmation: '',
    });

    const enviar: FormEventHandler = (e) => {
        e.preventDefault();
        post(route('password.store'), {
            onFinish: () => reset('password', 'password_confirmation'),
        });
    };

    return (
        <AsgAuthLayout title="Nueva contraseña" description="Escribe la contraseña nueva para tu cuenta.">
            <Head title="Nueva contraseña" />

            <form onSubmit={enviar} className="flex flex-col gap-4">
                <CampoAsg id="email" etiqueta="Correo electrónico" type="email" readOnly autoComplete="email" value={data.email} onChange={() => {}} error={errors.email} />

                <CampoAsg
                    id="password"
                    etiqueta="Contraseña nueva"
                    type="password"
                    required
                    autoFocus
                    autoComplete="new-password"
                    placeholder="Al menos 8 caracteres"
                    value={data.password}
                    onChange={(e) => setData('password', e.target.value)}
                    error={errors.password}
                />

                <CampoAsg
                    id="password_confirmation"
                    etiqueta="Repite la contraseña"
                    type="password"
                    required
                    autoComplete="new-password"
                    placeholder="Repite la contraseña"
                    value={data.password_confirmation}
                    onChange={(e) => setData('password_confirmation', e.target.value)}
                    error={errors.password_confirmation}
                />

                <button type="submit" disabled={processing} className={botonAsg} style={estiloBotonAsg}>
                    {processing && <LoaderCircle size={16} className="animate-spin" />}
                    Guardar contraseña
                </button>
            </form>
        </AsgAuthLayout>
    );
}