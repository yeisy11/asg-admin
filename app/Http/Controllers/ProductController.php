<?php

namespace App\Http\Controllers;

use App\Http\Requests\ProductRequest;
use App\Models\Product;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ProductController extends Controller
{
    public function index(Request $request): Response
    {
        $search = trim((string) $request->query('search', ''));

        $products = Product::query()
            ->when($search !== '', function ($query) use ($search) {
                $like = '%'.addcslashes($search, '%_\\').'%';

                $query->where(function ($q) use ($like) {
                    $q->where('code', 'like', $like)
                        ->orWhere('name', 'like', $like)
                        ->orWhere('reference', 'like', $like)
                        ->orWhere('color', 'like', $like);
                });
            })
            ->orderBy('id') // por id: ordenar por código texto dejaría ASG1000 antes de ASG999
            ->paginate(15)
            ->withQueryString()
            ->through(fn (Product $p) => [
                'id' => $p->id,
                'code' => $p->code,
                'name' => $p->name,
                'reference' => $p->reference,
                'color' => $p->color,
                'price' => $p->price,
            ]);

        return Inertia::render('productos/index', [
            'products' => $products,
            'filters' => ['search' => $search],
        ]);
    }

    public function store(ProductRequest $request): RedirectResponse
    {
        Product::create($request->productData());

        return back();
    }

    public function update(ProductRequest $request, Product $product): RedirectResponse
    {
        $product->update($request->productData());

        return back();
    }

    /**
     * Borrado lógico: el producto desaparece de las listas y los desplegables,
     * pero el historial de inventario y ventas que lo usa se conserva.
     */
    public function destroy(Product $product): RedirectResponse
    {
        $product->delete();

        return back();
    }
}
