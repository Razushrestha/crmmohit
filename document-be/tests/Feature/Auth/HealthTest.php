<?php

namespace Tests\Feature\Auth;

use Tests\TestCase;

class HealthTest extends TestCase
{
    protected function shouldSeedRoles(): bool
    {
        return false;
    }

    public function test_health_endpoint_returns_ok(): void
    {
        $response = $this->getJson('/api/v1/health');

        $response->assertOk()
            ->assertJsonPath('data.status', 'ok')
            ->assertJsonPath('data.service', 'document-be');
    }
}
