<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    /**
     * Run the migrations.
     */
    public function up(): void {
        Schema::create('events', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('trusted_colla_id')->nullable()->constrained('trusted_collas')->nullOnDelete();
            $table->string('external_uid', 150)->nullable();
            $table->string('title');
            $table->text('description')->nullable();
            $table->string('image')->nullable();
            $table->json('itinerary')->nullable();
            $table->string('type', 30)->default('trobada');
            $table->dateTime('start_date')->index();
            $table->dateTime('end_date')->nullable();
            $table->dateTime('attendance_deadline')->nullable();
            $table->string('location');
            $table->string('address')->nullable();
            $table->string('map_url')->nullable();
            $table->boolean('is_public')->default(true)->index();
            $table->timestamps();
            $table->unique(['trusted_colla_id', 'external_uid']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void {
        Schema::dropIfExists('events');
    }
};
