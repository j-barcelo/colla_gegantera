<?php

namespace Web\Controllers;

use Illuminate\Contracts\View\View;
use Illuminate\Http\RedirectResponse;
use Throwable;
use Web\Requests\InstallRequest;
use Web\Services\InstallerService;

class InstallController {
    public function __construct(
        public InstallerService $installer,
    ) {}

    /**
     * Display the initial installation wizard.
     */
    public function index(): View {
        return view('install', [
            'title' => __('web::install.page_title'),
            'detectedAppUrl' => rtrim(url('/'), '/'),
        ]);
    }

    /**
     * Process the initial installation and create the administrator account.
     */
    public function store(InstallRequest $request): RedirectResponse {
        try {
            $this->installer->install($request->validated());
        } catch (Throwable $exception) {
            return back()
                ->withErrors(['db_connection' => __('web::install.db_error_prefix') . $exception->getMessage()])
                ->withInput($request->except(['db_password', 'mail_password', 'admin_password', 'admin_password_confirmation']));
        }

        return redirect()->route('home')->with('status', __('web::install.completed'));
    }
}
