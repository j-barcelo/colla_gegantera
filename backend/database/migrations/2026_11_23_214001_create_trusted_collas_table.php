<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    /**
     * Run the migrations.
     */
    public function up(): void {
        Schema::create('trusted_collas', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('api_url')->unique();
            $table->string('logo_url')->nullable();
            $table->string('primary_color', 7)->nullable();
            $table->text('shared_secret');
            $table->boolean('can_send')->default(true);
            $table->boolean('can_receive')->default(true);
            $table->timestamp('last_synced_at')->nullable();
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void {
        Schema::dropIfExists('trusted_collas');
    }
};
