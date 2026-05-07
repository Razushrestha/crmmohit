<?php

namespace Database\Factories;

use App\Domain\Requests\States\Draft;
use App\Models\DocumentRequest;
use App\Models\Organization;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<DocumentRequest>
 */
class DocumentRequestFactory extends Factory
{
    protected $model = DocumentRequest::class;

    public function definition(): array
    {
        return [
            'uuid' => (string) Str::uuid(),
            'organization_id' => Organization::factory(),
            'template_name' => 'Standard Mortgage Docs',
            'assigned_broker_id' => User::factory(),
            'created_by_id' => User::factory(),
            'primary_applicant_name' => fake()->name(),
            'primary_applicant_email' => fake()->unique()->safeEmail(),
            'primary_applicant_phone' => fake()->e164PhoneNumber(),
            'has_secondary_applicant' => false,
            'state' => Draft::class,
            'due_at' => now()->addDays(14),
        ];
    }
}
