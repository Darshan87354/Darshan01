import socket
import ipaddress
import urllib.parse
from typing import Tuple, List

# Cloud metadata and forbidden hostnames
BLOCKED_HOSTNAMES = {
    "localhost",
    "metadata.google.internal",
    "metadata.internal",
    "instance-data",
    "169.254.169.254",
}

BLOCKED_IP_NETWORKS = [
    ipaddress.ip_network("0.0.0.0/8"),          # Current network
    ipaddress.ip_network("10.0.0.0/8"),         # RFC 1918 Private
    ipaddress.ip_network("100.64.0.0/10"),      # Shared Address Space
    ipaddress.ip_network("127.0.0.0/8"),        # Loopback
    ipaddress.ip_network("169.254.0.0/16"),     # Link-Local / Cloud Metadata
    ipaddress.ip_network("172.16.0.0/12"),      # RFC 1918 Private
    ipaddress.ip_network("192.0.0.0/24"),       # IETF Protocol Assignments
    ipaddress.ip_network("192.0.2.0/24"),       # TEST-NET-1
    ipaddress.ip_network("192.168.0.0/16"),     # RFC 1918 Private
    ipaddress.ip_network("198.18.0.0/15"),      # Benchmarking
    ipaddress.ip_network("198.51.100.0/24"),    # TEST-NET-2
    ipaddress.ip_network("203.0.113.0/24"),     # TEST-NET-3
    ipaddress.ip_network("224.0.0.0/4"),        # Multicast
    ipaddress.ip_network("240.0.0.0/4"),        # Reserved
    ipaddress.ip_network("255.255.255.255/32"), # Broadcast
    # IPv6 ranges
    ipaddress.ip_network("::/128"),             # Unspecified
    ipaddress.ip_network("::1/128"),            # Loopback
    ipaddress.ip_network("fc00::/7"),           # Unique Local Address (ULA)
    ipaddress.ip_network("fe80::/10"),          # Link-Local
    ipaddress.ip_network("ff00::/8"),           # Multicast
]

def is_ip_blocked(ip: ipaddress.IPv4Address | ipaddress.IPv6Address) -> Tuple[bool, str]:
    """Check if an IP address belongs to blocked/private ranges."""
    # Convert IPv4-mapped IPv6 (::ffff:127.0.0.1) to IPv4
    if isinstance(ip, ipaddress.IPv6Address) and ip.ipv4_mapped:
        ip = ip.ipv4_mapped

    if ip.is_loopback:
        return True, f"Loopback address ({ip}) is blocked"
    if ip.is_private:
        return True, f"Private IP address ({ip}) is blocked"
    if ip.is_link_local:
        return True, f"Link-local / Cloud metadata address ({ip}) is blocked"
    if ip.is_multicast:
        return True, f"Multicast address ({ip}) is blocked"
    if ip.is_reserved:
        return True, f"Reserved IP address ({ip}) is blocked"
    if ip.is_unspecified:
        return True, f"Unspecified address ({ip}) is blocked"

    for network in BLOCKED_IP_NETWORKS:
        if ip in network:
            return True, f"IP {ip} belongs to restricted subnet {network}"

    return False, "Safe"

def validate_url_for_ssrf(url_string: str) -> Tuple[bool, str, List[str]]:
    """
    Validates a URL against Server-Side Request Forgery (SSRF) threats:
    - Scheme must be strictly http or https
    - Hostname cannot be localhost, metadata, or private/internal domains
    - DNS resolution is performed for all A and AAAA records
    - Every resolved IP is checked against private/link-local/cloud ranges
    """
    if not url_string or not isinstance(url_string, str):
        return False, "URL cannot be empty", []

    url_string = url_string.strip()

    try:
        parsed = urllib.parse.urlsplit(url_string)
    except Exception as e:
        return False, f"Malformed URL syntax: {str(e)}", []

    # Scheme validation
    scheme = (parsed.scheme or "").lower()
    if scheme not in ("http", "https"):
        return False, f"Invalid scheme '{scheme}'. Only HTTP and HTTPS are permitted.", []

    # Hostname validation
    hostname = parsed.hostname
    if not hostname:
        return False, "URL must contain a valid hostname", []

    hostname_lower = hostname.lower().strip(".")

    # Direct blocked hostnames
    if hostname_lower in BLOCKED_HOSTNAMES:
        return False, f"Direct access to '{hostname_lower}' is blocked (SSRF Protection)", []

    # Check for domain suffix matches
    if hostname_lower.endswith(".local") or hostname_lower.endswith(".internal") or hostname_lower.endswith(".localhost"):
        return False, f"Internal domain '{hostname_lower}' is blocked (SSRF Protection)", []

    # Port validation (if specified, enforce standard web ports or safe range)
    if parsed.port:
        if parsed.port in (22, 23, 25, 3306, 5432, 6379, 27017, 11211):
            return False, f"Access to port {parsed.port} is blocked for security", []

    # Resolve hostname to IP addresses
    resolved_ips = []
    try:
        # getaddrinfo handles both IPv4 and IPv6 resolution
        addr_info = socket.getaddrinfo(hostname_lower, parsed.port or (443 if scheme == "https" else 80), proto=socket.IPPROTO_TCP)
        for entry in addr_info:
            sockaddr = entry[4]
            ip_str = sockaddr[0]
            if ip_str not in resolved_ips:
                resolved_ips.append(ip_str)
    except socket.gaierror:
        # Cannot resolve domain
        return False, f"Unable to resolve domain '{hostname_lower}'", []
    except Exception as e:
        return False, f"DNS resolution failed: {str(e)}", []

    if not resolved_ips:
        return False, f"No IP addresses resolved for domain '{hostname_lower}'", []

    # Check every resolved IP address
    for ip_str in resolved_ips:
        try:
            ip_obj = ipaddress.ip_address(ip_str)
            blocked, reason = is_ip_blocked(ip_obj)
            if blocked:
                return False, f"SSRF Protection: Hostname resolves to blocked destination: {reason}", resolved_ips
        except ValueError:
            return False, f"Invalid IP representation resolved: {ip_str}", resolved_ips

    return True, "URL is safe for scanning", resolved_ips

