<?php

namespace Web\Controllers;

use App\Http\Controllers\Controller;
use App\Services\BrandingService;
use Illuminate\Contracts\View\View;

class HomeController extends Controller {
    public function index(BrandingService $brandingService): View {
        $branding = $brandingService->getBranding();

        return view('home', [
            'title' => $branding['colla_name'],
            'branding' => $branding,
        ]);
    }
}
