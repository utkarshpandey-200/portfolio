<?php
// Read-only MCP server (Streamable HTTP, stateless, JSON responses) at /mcp.
// Serves assets/agent-data.json, which is already public. No auth, no writes, no outbound calls.
declare(strict_types=1);

const VERSIONS = ['2025-11-25', '2025-06-18'];

header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Accept, Authorization, MCP-Protocol-Version, Mcp-Session-Id');
header('Cache-Control: no-store');

function send(int $status, ?array $body = null): never {
    http_response_code($status);
    if ($body !== null) {
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode($body, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    }
    exit;
}
function fail(int $status, mixed $id, int $code, string $message): never {
    send($status, ['jsonrpc' => '2.0', 'id' => $id, 'error' => ['code' => $code, 'message' => $message]]);
}

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
if ($method === 'OPTIONS') send(204);
if ($method !== 'POST') {
    header('Allow: POST, OPTIONS');
    fail(405, null, -32000, 'This MCP endpoint accepts POST only.');
}

$raw = (string) file_get_contents('php://input', false, null, 0, 65537);
if (strlen($raw) > 65536) fail(413, null, -32600, 'Request too large.');
$req = json_decode($raw);
if (json_last_error() !== JSON_ERROR_NONE) fail(400, null, -32700, 'Parse error.');
if (!is_object($req) || ($req->jsonrpc ?? null) !== '2.0') fail(400, null, -32600, 'Invalid request.');
if (!isset($req->method)) {
    // A client's response to a server request: accepted, though this server never sends any.
    if (property_exists($req, 'result') || property_exists($req, 'error')) send(202);
    fail(400, null, -32600, 'Invalid request.');
}
if (!is_string($req->method)) fail(400, null, -32600, 'Invalid request.');
if (!property_exists($req, 'id')) send(202); // notification
$id = $req->id;
if (!is_string($id) && !is_int($id)) fail(400, null, -32600, 'Invalid request id.');

$version = $_SERVER['HTTP_MCP_PROTOCOL_VERSION'] ?? null;
if ($req->method !== 'initialize' && $version !== null && !in_array($version, VERSIONS, true)) {
    fail(400, $id, -32600, 'Unsupported MCP-Protocol-Version. Supported: ' . implode(', ', VERSIONS));
}

$params = isset($req->params) && is_object($req->params) ? $req->params : new stdClass();
$none = ['type' => 'object', 'properties' => new stdClass()];
$readOnly = ['readOnlyHint' => true, 'openWorldHint' => false];
$tools = [
    ['name' => 'get_profile', 'description' => 'Get who Utkarsh Pandey is: summary, current role and work history.', 'inputSchema' => $none, 'annotations' => $readOnly],
    ['name' => 'get_contact', 'description' => 'Get the ways to reach Utkarsh Pandey: LinkedIn, contact section and resume link.', 'inputSchema' => $none, 'annotations' => $readOnly],
    ['name' => 'list_case_studies', 'description' => 'List marketing case studies by Utkarsh Pandey with a summary and results. Use a slug with get_case_study for the full text.', 'inputSchema' => $none, 'annotations' => $readOnly],
    ['name' => 'get_case_study', 'description' => 'Get one full case study: objective, audience, strategy and results.', 'inputSchema' => [
        'type' => 'object',
        'properties' => ['slug' => ['type' => 'string', 'description' => 'Slug from list_case_studies, for example "referral-program".']],
        'required' => ['slug'],
    ], 'annotations' => $readOnly],
];

function call_tool(string $name, object $args, mixed $id): array {
    $file = @file_get_contents(__DIR__ . '/assets/agent-data.json');
    $data = $file === false ? null : json_decode($file, true);
    if (!is_array($data)) fail(500, $id, -32603, 'Site data is unavailable.');
    switch ($name) {
        case 'get_profile': $out = $data['profile']; break;
        case 'get_contact': $out = $data['contact']; break;
        case 'list_case_studies':
            $keep = array_flip(['slug', 'name', 'summary', 'results', 'url']);
            $out = array_map(fn($c) => array_intersect_key($c, $keep), $data['caseStudies']);
            break;
        case 'get_case_study':
            $out = null;
            foreach ($data['caseStudies'] as $c) if ($c['slug'] === ($args->slug ?? null)) $out = $c;
            if ($out === null) {
                $slugs = implode(', ', array_column($data['caseStudies'], 'slug'));
                return ['content' => [['type' => 'text', 'text' => "Unknown slug. Available: $slugs"]], 'isError' => true];
            }
            break;
        default: fail(200, $id, -32602, 'Unknown tool.');
    }
    return ['content' => [['type' => 'text', 'text' => json_encode($out, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE)]]];
}

switch ($req->method) {
    case 'initialize':
        $asked = $params->protocolVersion ?? null;
        $result = [
            'protocolVersion' => in_array($asked, VERSIONS, true) ? $asked : VERSIONS[0],
            'capabilities' => ['tools' => new stdClass()],
            'serverInfo' => ['name' => 'com.pandeyutkarsh/portfolio', 'title' => 'Utkarsh Pandey portfolio', 'version' => '1.0.0'],
        ];
        break;
    case 'ping': $result = new stdClass(); break;
    case 'tools/list': $result = ['tools' => $tools]; break;
    case 'tools/call':
        $args = isset($params->arguments) && is_object($params->arguments) ? $params->arguments : new stdClass();
        $result = call_tool(is_string($params->name ?? null) ? $params->name : '', $args, $id);
        break;
    default: fail(200, $id, -32601, 'Method not found.');
}
send(200, ['jsonrpc' => '2.0', 'id' => $id, 'result' => $result]);
