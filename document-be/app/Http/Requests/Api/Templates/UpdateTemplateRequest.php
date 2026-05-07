<?php

namespace App\Http\Requests\Api\Templates;

use Illuminate\Foundation\Http\FormRequest;

class UpdateTemplateRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can('update', $this->route('template')) ?? false;
    }

    public function rules(): array
    {
        return (new StoreTemplateRequest)->rules();
    }
}
