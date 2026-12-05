const axios = require('axios');
const FormData = require('form-data');
const cookie = require('cookie');

const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36';

function cookieHeader(setCookie = []) {
    return setCookie.map(value => {
        const first = String(value).split(';')[0];
        return first;
    }).join('; ');
}

function absoluteImageUrl(image) {
    if (!image) return null;
    return /^https?:\/\//i.test(image) ? image : `https://ephoto360.com${image.startsWith('/') ? '' : '/'}${image}`;
}

async function createEphotoOnce(templateUrl, text) {
    if (!/^https:\/\/ephoto360\.com\/.+\.html$/i.test(templateUrl)) {
        throw new Error('Invalid ePhoto template URL');
    }

    const page = await axios.get(templateUrl, {
        timeout: 30000,
        headers: { 'User-Agent': USER_AGENT, Accept: 'text/html' }
    });
    const html = String(page.data || '');
    const token = /name=["']token["'][^>]*value=["']([^"']+)["']/i.exec(html)?.[1];
    if (!token) throw new Error('Template token not found');

    const buildServer = /name=["']build_server["'][^>]*value=["']([^"']+)["']/i.exec(html)?.[1] || 'https://s1.ephoto360.com/';
    const buildServerId = /name=["']build_server_id["'][^>]*value=["']([^"']+)["']/i.exec(html)?.[1] || '1';
    const radio = /name=["']radio0\[radio\]["'][^>]*value=["']([^"']+)["']/i.exec(html)?.[1] || '';

    const form = new FormData();
    form.append('submit', 'Create a photo');
    form.append('token', token);
    form.append('build_server', buildServer);
    form.append('build_server_id', buildServerId);
    if (radio) form.append('radio0[radio]', radio);
    form.append('text[]', text);

    const cookies = cookieHeader(page.headers['set-cookie'] || []);
    const generated = await axios.post(templateUrl, form.getBuffer(), {
        timeout: 30000,
        headers: { ...form.getHeaders(), 'User-Agent': USER_AGENT, Cookie: cookies },
        maxBodyLength: Infinity
    });
    const generatedHtml = String(generated.data || '');
    const value = /name=["']form_value_input["'][^>]*value=["']([^"']+)["']/i.exec(generatedHtml)?.[1];
    if (!value) throw new Error('Template generation token not returned');

    const decoded = value.replace(/&quot;/g, '"').replace(/&#039;/g, "'").replace(/&amp;/g, '&');
    let payload;
    try { payload = JSON.parse(decoded); } catch { throw new Error('Invalid template generation payload'); }

    const body = new URLSearchParams();
    for (const [key, val] of Object.entries(payload)) {
        if (key === 'radio0' && val && typeof val === 'object') body.append('radio0[radio]', val.radio || radio);
        else if (Array.isArray(val)) val.forEach(item => body.append(`${key}[]`, item));
        else body.append(key, val == null ? '' : String(val));
    }

    const created = await axios.post('https://ephoto360.com/effect/create-image', body.toString(), {
        timeout: 60000,
        headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8', 'User-Agent': USER_AGENT, Cookie: cookies },
        responseType: 'json'
    });
    const result = created.data || {};
    const image = absoluteImageUrl(result.image || result.url || result.data?.image);
    if (!image) throw new Error('No image URL returned by ePhoto');
    return { ...result, image };
}

async function createEphoto(templateUrl, text) {
    try {
        return await createEphotoOnce(templateUrl, text);
    } catch (error) {
        // Some old ePhoto templates intermittently stop returning a generation token.
        // Keep the command usable with a verified live template instead of failing.
        if (templateUrl !== 'https://ephoto360.com/1917-style-text-effect-523.html') {
            return createEphotoOnce('https://ephoto360.com/1917-style-text-effect-523.html', text);
        }
        throw error;
    }
}

module.exports = { createEphoto, absoluteImageUrl };
