<?php

namespace App\Http\Requests;

use App\Models\Product;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class ProductRequest extends FormRequest
{
    public function authorize(): bool
    {
        // Las rutas ya están protegidas con el middleware 'auth'.
        return true;
    }

    /** Limpia espacios y deja el precio como número entero (acepta "80.000" o "$80,000"). */
    protected function prepareForValidation(): void
    {
        $clean = fn ($value) => is_string($value) ? trim($value) : $value;
        $price = $this->input('price');

        $this->merge([
            'name' => $clean($this->input('name')),
            'reference' => $clean($this->input('reference')),
            'color' => $clean($this->input('color')),
            'price' => is_string($price) ? preg_replace('/\D/', '', $price) : $price,
        ]);
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            'reference' => ['required', 'string', 'max:100'],
            'color' => ['required', 'string', 'max:50'],
            'price' => ['required', 'integer', 'min:0', 'max:100000000'],
        ];
    }

    /** Un mismo artículo + referencia + color no se puede registrar dos veces. */
    public function after(): array
    {
        return [
            function (Validator $validator) {
                if ($validator->errors()->isNotEmpty()) {
                    return;
                }

                /** @var Product|null $current */
                $current = $this->route('product');

                $exists = Product::query()
                    ->where('name', $this->input('name'))
                    ->where('reference', $this->input('reference'))
                    ->where('color', $this->input('color'))
                    ->when($current, fn ($q) => $q->where('id', '!=', $current->id))
                    ->exists();

                if ($exists) {
                    $validator->errors()->add('name', 'Ya existe un producto con ese nombre, referencia y color.');
                }
            },
        ];
    }

    public function messages(): array
    {
        return [
            'name.required' => 'El nombre del artículo es obligatorio.',
            'reference.required' => 'La referencia es obligatoria.',
            'color.required' => 'El color es obligatorio.',
            'price.required' => 'El precio es obligatorio.',
            'price.integer' => 'El precio debe ser un número entero.',
            'price.min' => 'El precio no puede ser negativo.',
            'price.max' => 'El precio es demasiado alto.',
        ];
    }

    /** Solo se guardan los campos del producto; el código (ASG001) lo genera el sistema. */
    public function productData(): array
    {
        return $this->safe()->only(['name', 'reference', 'color', 'price']);
    }
}
